// ============================================================================
// READING A MENU
// Finds the words in photos and PDFs of a menu, on this device. The files are never sent
// or saved. The reader is the open source Tesseract engine; its files are part of this
// site and app (see textReader() in vite.config.ts), not loaded from anywhere else.
//
// Workflow: turn each photo into a level, evenly lit black-on-white page (page.ts, in a
// thread of its own), start the engine in another thread, read, and shut both down again
// because they hold about 100 MB while they run. A PDF that contains its text needs
// neither (pdf.ts).
//
// Bottles on a shelf are read in another way: their print is found first (labels.ts), and
// the engine gets one line of it at a time.
// ============================================================================
import type { LabelWord } from './bottles';
import { inReadingOrder, type Word } from './columns';
import { mend } from './mend';
import { isLink } from './menuText';
import type { ReadLine } from './merge';
import { GRAINY, type Gray } from './page';
import type { Jobs } from './page.worker';
import { openPdf, type Pdf } from './pdf';

/** Longest side given to the engine. More is slower without reading better. */
const LONG_SIDE = 2400;
/** Small pictures are enlarged to this, because letters under about 20 pixels are misread. */
const SHORT_SIDE = 1500;

/** Longest side of the picture shown while reading. */
const PREVIEW_SIDE = 900;

/** What would make the next photo clearer. */
export type Tip = 'closer' | 'light' | 'steady';
/** Letters smaller than this many pixels on the photo are easily misread. */
const SMALL_PRINT = 15;

export interface Progress {
  step: 'loading' | 'reading';
  part: number;
  /** Which page this is, and how many there are. */
  page?: number;
  pages?: number;
}

interface Picture {
  picture: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

/** The file could not be opened as a picture or PDF. */
export class NotAPicture extends Error {}

async function open(photo: Blob): Promise<Picture> {
  const address = URL.createObjectURL(photo);
  const img = new Image();
  img.src = address;
  try {
    await img.decode(); // also turns the photo the way it was taken
  } catch {
    URL.revokeObjectURL(address);
    throw new NotAPicture();
  }
  return { picture: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(address) };
}

/** A small copy to show on the screen, so the full photo can be let go at once. */
function copyOf({ picture, width, height }: Picture): HTMLCanvasElement {
  const scale = Math.min(1, PREVIEW_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext('2d')?.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** The thread that straightens and cleans pages. */
interface Helper {
  ask: <J extends keyof Jobs>(job: J, ...args: Parameters<Jobs[J]>) => Promise<ReturnType<Jobs[J]>>;
  stop: () => void;
}
function startHelper(stopped: Promise<never>): Helper {
  const worker = new Worker(new URL('./page.worker.ts', import.meta.url), { type: 'module' });
  let count = 0;
  return {
    stop: () => worker.terminate(),
    ask: (job, ...args) => Promise.race([stopped, new Promise<never>((done, fail) => {
      const id = ++count;
      const answer = ({ data }: MessageEvent<{ id: number; result: never; error?: string }>) => {
        if (data.id !== id) return;
        worker.removeEventListener('message', answer);
        if (data.error) fail(new Error(data.error));
        else done(data.result);
      };
      worker.addEventListener('message', answer);
      worker.addEventListener('error', () => fail(new Error('The page worker did not start')), { once: true });
      worker.postMessage({ id, job, args });
    })]),
  };
}

/** A page to read, with what the photo was like. `zoom` is how much it was enlarged. */
type Page = Gray & { grain: number; zoom: number };

/** The photo in black on white, without the table around the menu. */
async function prepare({ picture, width, height, close }: Picture, { ask }: Helper): Promise<Page> {
  /** Draws a part of the photo as large as is useful, and evens out its light. */
  const look = async (part: { left: number; top: number; width: number; height: number }) => {
    const [pw, ph] = [part.width * width, part.height * height];
    const scale = Math.min(LONG_SIDE / Math.max(pw, ph), Math.max(1, SHORT_SIDE / Math.min(pw, ph)));
    const [w, h] = [Math.max(1, Math.round(pw * scale)), Math.max(1, Math.round(ph * scale))];
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    if (!pen) throw new Error('No canvas');
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, w, h);
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(picture, part.left * width, part.top * height, pw, ph, 0, 0, w, h);
    const { page, area } = await ask('flatten', pen.getImageData(0, 0, w, h).data, w, h);
    return { area, page: { ...page, zoom: scale } };
  };
  try {
    const { page, area } = await look({ left: 0, top: 0, width: 1, height: 1 });
    // A menu that fills only part of the photo is read from a closer look at that part.
    return area && area.width * area.height < 0.8 ? (await look(area)).page : page;
  } finally {
    close();
  }
}

/** The engine takes a picture, not a list of brightnesses. */
function canvasOf({ data, width, height }: Gray): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const pixels = new ImageData(width, height);
  for (let i = 0; i < data.length; i++) {
    pixels.data[i * 4] = pixels.data[i * 4 + 1] = pixels.data[i * 4 + 2] = data[i]!;
    pixels.data[i * 4 + 3] = 255;
  }
  canvas.getContext('2d')?.putImageData(pixels, 0, 0);
  return canvas;
}

type Read = (Word & { confidence: number })[][];
/**
 * Specks come out as words the engine itself does not believe in. A name in fancy
 * lettering may too, but it starts its line or stands right beside surer words. Losing
 * a name is worse than misspelling it, because two drinks would become one.
 */
function believable(line: Read[number]): Read[number] {
  const kept: Read[number] = [];
  // Words with capitals in front of a clear price are a name, however odd the lettering.
  const priced = line.some((w) => w.confidence > 60 && /^\W?\d{1,3}([.,]\d{1,2})?$/.test(w.text));
  line.forEach((w, i) => {
    const near = (left: Word | undefined, right: Word | undefined) => Boolean(left && right && right.x0 - left.x1 < (w.y1 - w.y0) * 0.8);
    const after = line[i + 1];
    const beside = near(kept.at(-1), w) || (near(w, after) && after!.confidence > 60);
    const isWord = /^[\p{L}’']{3,}$/u.test(w.text);
    if (w.confidence > 60 || (beside && (isWord || w.confidence > 25)) || (i === 0 && isWord && w.confidence > 12) || (priced && /^\p{Lu}\p{Ll}{2,}$/u.test(w.text))) kept.push(w);
  });
  return kept;
}

/** From here on, a page is the right way up. */
const SURE = 0.5;
/** Letters in words the engine is sure of, as a part of all. Upside down it is sure of little. */
function sureness(lines: Read): number {
  const words = lines.flat().filter((w) => /[a-z]{3}/i.test(w.text));
  const letters = (list: Read[number]) => list.reduce((n, w) => n + w.text.length, 0);
  return letters(words.filter((w) => w.confidence > 70)) / Math.max(30, letters(words));
}

/** One badly read word makes a line doubtful, so the worst counts as much as all together. */
function surenessOf(words: Read[number]): number {
  const list = words.filter((w) => /\p{L}{2}/u.test(w.text)).map((w) => w.confidence);
  // Never quite 1: that is kept for text a person has typed.
  return list.length ? Math.min(0.99, (Math.min(...list) + list.reduce((a, b) => a + b, 0) / list.length) / 200) : 0.99;
}

/** A running text reader, for any number of pages. */
interface Reader {
  read: (page: Page, tell: (progress: Progress) => void) => Promise<{ lines: ReadLine[]; tip: Tip }>;
  stop: () => void;
}
/** Starts the engine. `log` hears how far it is. */
async function startEngine(log: (progress: Progress) => void, stopped: Promise<never>) {
  const { default: engine } = await import('tesseract.js');
  const folder = new URL(__READER_PATH__, document.baseURI.split('#')[0]).href;
  const starting = engine.createWorker('eng', engine.OEM.LSTM_ONLY, {
    workerPath: `${folder}worker.min.js`,
    corePath: `${folder}tesseract-core-simd-lstm.js`,
    langPath: folder.replace(/\/$/, ''),
    // The file is compressed, but carries no ".gz": Android would unpack and rename it.
    gzip: false,
    cacheMethod: 'none',
    workerBlobURL: false,
    logger: ({ status, progress }) => log(status === 'recognizing text' ? { step: 'reading', part: progress } : { step: 'loading', part: progress }),
    errorHandler: () => {}, // the promise below reports it
  });
  // Stopping while it starts must still shut it down once it has.
  const stop = () => void starting.then((worker) => worker.terminate()).catch(() => {});
  const worker = await Promise.race([starting, stopped]).catch((error: unknown) => {
    stop();
    throw error;
  });
  return { worker, stop };
}

async function startReader(tell: (progress: Progress) => void, { ask }: Helper, stopped: Promise<never>): Promise<Reader> {
  let report = tell;
  const { worker, stop } = await startEngine((progress) => report(progress), stopped);
  const readPage = async (side: Gray): Promise<Read> => {
    const { data } = await Promise.race([worker.recognize(canvasOf(side), {}, { blocks: true, text: false }), stopped]);
    return (data.blocks ?? []).flatMap((block) => block.paragraphs).flatMap((paragraph) => paragraph.lines).map((line) => line.words.map(({ text, confidence, bbox }) => ({ text, confidence, ...bbox })));
  };
  return {
    stop,
    async read(page, tellPage) {
      report = tellPage;
      // Most photos are right the first time. If little of it makes sense, the page may be
      // upside down, or lie on its side after all.
      const first = await ask('straighten', page);
      let [lines, best]: [Read, number] = [[], -1];
      const consider = async (side: Gray) => {
        const read = await readPage(side);
        const sure = sureness(read);
        if (sure > best) [lines, best] = [read, sure];
        return best >= SURE;
      };
      if (!(await consider(first.page)) && !(await consider(await ask('turnOver', first.page)))) {
        const other = (await ask('straighten', page, !first.sideways)).page;
        if (!(await consider(other))) await consider(await ask('turnOver', other));
      }
      const small = first.page.letter / page.zoom < SMALL_PRINT;
      return {
        lines: inReadingOrder(lines.map(believable)).map(({ text, words }) => ({ text: mend(text), sure: surenessOf(words) })),
        tip: page.grain > GRAINY ? 'light' : small ? 'closer' : 'steady',
      };
    },
  };
}

const isPdf = async (file: Blob): Promise<boolean> => file.type === 'application/pdf' || (await file.slice(0, 5).text()) === '%PDF-';

/**
 * Reads the words in photos and PDFs of a menu, one after the other. The files stay on the
 * device. Gives the lines of each photo or PDF, and a tip for a clearer photo. `onPicture` gets a
 * small copy of each page to show, and `signal` stops it at any time.
 */
export async function readMenuFiles(files: Blob[], onPicture: (preview: HTMLCanvasElement) => void, onProgress: (progress: Progress) => void, signal: AbortSignal): Promise<{ pages: ReadLine[][]; tip: Tip | null }> {
  // The engine keeps reporting for a moment after it was told to stop. Passing that on
  // would bring the "reading" screen back after Cancel, with nothing left to end it.
  const stopped = new Promise<never>((_, fail) => signal.addEventListener('abort', () => fail(signal.reason as Error), { once: true }));
  stopped.catch(() => {}); // it may be stopped while nothing waits for it
  let helper = null as Helper | null;
  let reader = null as Promise<Reader> | null;
  let pdf = null as Pdf | null;
  let [page, pages] = [0, files.length];
  const tell = (progress: Progress) => { if (!signal.aborted) onProgress({ ...progress, page, pages }); };
  const texts: ReadLine[][] = [];
  let tip = null as Tip | null;
  /** Starts the text reader only now, because a PDF may not need it. */
  const read = async (picture: Picture): Promise<void> => {
    signal.throwIfAborted();
    onPicture(copyOf(picture));
    helper ??= startHelper(stopped);
    reader ??= startReader(tell, helper, stopped);
    const [running, page] = await Promise.all([reader, prepare(picture, helper)]);
    const { lines, tip: advice } = await running.read(page, tell);
    texts.push(lines);
    tip = advice;
  };
  try {
    for (const file of files) {
      page++;
      tell({ step: 'loading', part: 0 });
      if (!(await isPdf(file))) {
        await read(await open(file));
        continue;
      }
      const opening = openPdf(file, LONG_SIDE);
      pdf = await Promise.race([opening, stopped]).catch((error: unknown) => {
        void opening.then((late) => late.close()).catch(() => {});
        throw error instanceof Error && error.name === 'InvalidPDFException' ? new NotAPicture() : error;
      });
      pages += pdf.pages - 1;
      const before = texts.length;
      for (let number = 1; number <= pdf.pages; number++) {
        if (number > 1) page++;
        tell({ step: 'reading', part: (number - 1) / pdf.pages });
        const found = await Promise.race([pdf.page(number), stopped]);
        if ('lines' in found) texts.push(found.lines.filter((text) => !isLink(text)).map((text) => ({ text, sure: 0.99 })));
        else await read({ picture: found.picture, width: found.picture.width, height: found.picture.height, close: () => {} });
      }
      // Its pages follow each other. Joining them here keeps them from being taken for two
      // photos of one page, which would mix up drinks that look alike.
      texts.push(texts.splice(before).flatMap((lines, i) => (i ? [{ text: '', sure: 1 }, ...lines] : lines)));
      pdf.close();
      pdf = null;
    }
    return { pages: texts, tip };
  } finally {
    pdf?.close();
    helper?.stop();
    void reader?.then((running) => running.stop()).catch(() => {});
  }
}

// --- Bottles ------------------------------------------------------------------------
/** Longest side of a shelf photo. Letters of a few millimeters still show at this size. */
const SHELF_SIDE = 2300;
/**
 * The looks a photo gets, those that find most first. Each color of light shows other
 * labels: red print on glass is dark only without the red. The large letters of a close-up
 * are found on a copy of half the size.
 */
const LOOKS = [{ from: 'gray', light: false }, { from: 'gray', light: true }, { from: 'half', light: false }, { from: 'half', light: true }, { from: 'least', light: false }, { from: 'red', light: true }] as const;
type Shade = (typeof LOOKS)[number]['from'];
/** A cluttered photo has hundreds of lines that are no print. The largest are worth reading. */
const MOST_LINES = 110;
/** White around a cut-out line; see cut() in labels.ts. */
const EDGE = 12;
/** Reads small print scattered over a picture, or a single line. */
const [SCATTERED, ONE_LINE] = ['11', '7'];
/** Told, the engine does not have to guess it from a few letters, and complain. */
const DPI = '200';

/**
 * Finds the words on the labels in photos of bottles. The photos stay on the device.
 * `onWords` gets everything read so far after each look, so finds show up at once.
 */
export async function readBottles(files: Blob[], onPicture: (preview: HTMLCanvasElement) => void, onProgress: (progress: Progress) => void, onWords: (words: LabelWord[], photo: number) => void, signal: AbortSignal): Promise<void> {
  const stopped = new Promise<never>((_, fail) => signal.addEventListener('abort', () => fail(signal.reason as Error), { once: true }));
  stopped.catch(() => {});
  let page = 0;
  const tell = (step: Progress['step'], part: number) => { if (!signal.aborted) onProgress({ step, part, page, pages: files.length }); };
  const helper = startHelper(stopped);
  const starting = startEngine(({ step, part }) => { if (step === 'loading') tell(step, part); }, stopped);
  starting.catch(() => {}); // awaited below, but opening a photo may fail before that
  try {
    for (const file of files) {
      page++;
      tell('loading', 0);
      const photo = await open(file);
      let gray: Record<Shade, Gray>;
      let scale: number;
      try {
        onPicture(copyOf(photo));
        // Enlarging a small photo helps the finder see separate letters.
        scale = Math.min(2.2, SHELF_SIDE / Math.max(photo.width, photo.height));
        gray = shadesOf(photo, scale);
      } finally {
        photo.close();
      }
      const { worker } = await starting;
      const words: LabelWord[] = [];
      const side = Math.max(gray.gray.width, gray.gray.height);
      const recognize = async (picture: Gray): Promise<Read[number]> => {
        const { data } = await Promise.race([worker.recognize(canvasOf(picture), {}, { blocks: true, text: false }), stopped]);
        return (data.blocks ?? []).flatMap((block) => block.paragraphs).flatMap((p) => p.lines).flatMap((l) => l.words).map(({ text, confidence, bbox }) => ({ text, confidence, ...bbox }));
      };

      // --- Line by line
      await worker.setParameters({ tessedit_pageseg_mode: ONE_LINE as never, user_defined_dpi: DPI });
      for (const [i, { from, light }] of LOOKS.entries()) {
        const lines = (await helper.ask('labels', gray[from], light)).slice(0, MOST_LINES);
        for (const [n, line] of lines.entries()) {
          const across = (line.x1 - line.x0) / Math.max(1, line.picture.width - EDGE * 2);
          const side = Math.max(gray[from].width, gray[from].height);
          for (const w of await recognize(line.picture)) words.push({ text: w.text, confidence: w.confidence, x0: (line.x0 + (w.x0 - EDGE) * across) / side, x1: (line.x0 + (w.x1 - EDGE) * across) / side, y0: line.y0 / side, y1: line.y1 / side });
          tell('reading', (i + (n + 1) / lines.length) / (LOOKS.length + 1));
        }
        signal.throwIfAborted();
        onWords([...words], page - 1);
      }

      // --- And once as a whole, for letters that touch each other or the edge of a label
      await worker.setParameters({ tessedit_pageseg_mode: SCATTERED as never, user_defined_dpi: DPI });
      const whole = tilesOf(gray.red, true);
      for (const [n, { picture, left, top }] of whole.entries()) {
        for (const w of await recognize(picture)) words.push({ text: w.text, confidence: w.confidence, x0: (left + w.x0) / side, x1: (left + w.x1) / side, y0: (top + w.y0) / side, y1: (top + w.y1) / side });
        tell('reading', (LOOKS.length + (n + 1) / whole.length) / (LOOKS.length + 1));
      }
      signal.throwIfAborted();
      onWords([...words], page - 1);
    }
  } finally {
    helper.stop();
    void starting.then(({ stop }) => stop()).catch(() => {});
  }
}

/** The photo in the shades that the looks need. */
function shadesOf({ picture, width, height }: Picture, scale: number): Record<Shade, Gray> {
  const [w, h] = [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) throw new Error('No canvas');
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(picture, 0, 0, w, h);
  const { data } = pen.getImageData(0, 0, w, h);
  const empty = (): Gray => ({ data: new Uint8ClampedArray(w * h), width: w, height: h });
  const made = { gray: empty(), red: empty(), least: empty() };
  for (let i = 0; i < w * h; i++) {
    const [r, g, b] = [data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!];
    made.gray.data[i] = r * 0.3 + g * 0.59 + b * 0.11;
    made.red.data[i] = r;
    made.least.data[i] = Math.min(r, g, b);
  }
  return { ...made, half: halfOf(made.gray) };
}
/** Each pixel is the average of four. */
function halfOf({ data, width, height }: Gray): Gray {
  const [w, h] = [Math.max(1, width >> 1), Math.max(1, height >> 1)];
  const half = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = Math.min(y * 2, height - 2) * width + x * 2;
    half[y * w + x] = (data[i]! + data[i + 1]! + data[i + width]! + data[i + width + 1]!) / 4;
  }
  return { data: half, width: w, height: h };
}

/** Cuts a photo into overlapping squares that the engine can keep an overview of. */
function tilesOf({ data, width, height }: Gray, negative: boolean): { picture: Gray; left: number; top: number }[] {
  const [size, step] = [1200, 960];
  const tiles: { picture: Gray; left: number; top: number }[] = [];
  for (let top = 0; top < Math.max(1, height - (size - step)); top += step) {
    for (let left = 0; left < Math.max(1, width - (size - step)); left += step) {
      const picture: Gray = { width: Math.min(size, width - left), height: Math.min(size, height - top), data: new Uint8ClampedArray(0) };
      picture.data = new Uint8ClampedArray(picture.width * picture.height);
      for (let y = 0; y < picture.height; y++) for (let x = 0; x < picture.width; x++) {
        const value = data[(top + y) * width + left + x]!;
        picture.data[y * picture.width + x] = negative ? 255 - value : value;
      }
      tiles.push({ picture, left, top });
    }
  }
  return tiles;
}
