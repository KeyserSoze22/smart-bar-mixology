// ============================================================================
// READING A PHOTO
// Finds the words in a picture of a menu, on this device. The photo is never sent or
// saved. The reader is the open source Tesseract engine; its files are part of this
// site and app (see textReader() in vite.config.ts), not loaded from anywhere else.
//
// Workflow: turn the photo into an evenly lit black-on-white page, start the engine in
// its own thread so the screen keeps moving, read, and shut it down again because it
// holds about 100 MB while it runs.
// ============================================================================

import { arrange, type Word } from './columns';
import { flatten, inkOf, printArea, rotate, straighten, type Gray } from './page';

/** Longest side given to the engine. More is slower without reading better. */
const LONG_SIDE = 2400;
/** Small pictures are enlarged to this, because letters under about 20 pixels are misread. */
const SHORT_SIDE = 1500;

/** Longest side of the picture shown while reading. */
const PREVIEW_SIDE = 900;

export type Progress = { step: 'loading' | 'reading'; part: number };

/** The photo could not be opened as a picture. */
export class NotAPicture extends Error {}

async function open(photo: Blob): Promise<{ picture: CanvasImageSource; width: number; height: number; close: () => void }> {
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
function copyOf(picture: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const scale = Math.min(1, PREVIEW_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext('2d')?.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** The photo in black on white, without the table around the menu. */
async function prepare(photo: Blob, onPicture: (preview: HTMLCanvasElement) => void): Promise<Gray> {
  const { picture, width, height, close } = await open(photo);
  onPicture(copyOf(picture, width, height));
  /** Draws a part of the photo as large as is useful, and evens out its light. */
  const look = (part: { left: number; top: number; width: number; height: number }): Gray => {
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
    return flatten(pen.getImageData(0, 0, w, h).data, w, h);
  };
  try {
    const whole = look({ left: 0, top: 0, width: 1, height: 1 });
    // A menu that fills only part of the photo is read from a closer look at that part.
    const area = printArea(inkOf(whole));
    return area && area.width * area.height < 0.8 ? look(area) : whole;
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

/** Reads the words in a photo. Stops early, with an AbortError, when asked to. */
export async function readPhoto(photo: Blob, onPicture: (preview: HTMLCanvasElement) => void, onProgress: (progress: Progress) => void, signal: AbortSignal): Promise<string> {
  // The engine keeps reporting for a moment after it was told to stop. Passing that on
  // would bring the "reading" screen back after Cancel, with nothing left to end it.
  const tell = (progress: Progress) => { if (!signal.aborted) onProgress(progress); };
  tell({ step: 'loading', part: 0 });
  const [{ default: engine }, page] = await Promise.all([import('tesseract.js'), prepare(photo, (preview) => { if (!signal.aborted) onPicture(preview); })]);
  signal.throwIfAborted();
  const folder = new URL(__READER_PATH__, document.baseURI.split('#')[0]).href;
  const starting = engine.createWorker('eng', engine.OEM.LSTM_ONLY, {
    workerPath: `${folder}worker.min.js`,
    corePath: `${folder}tesseract-core-simd-lstm.js`,
    langPath: folder.replace(/\/$/, ''),
    // The file is compressed, but carries no ".gz": Android would unpack and rename it.
    gzip: false,
    cacheMethod: 'none',
    workerBlobURL: false,
    logger: ({ status, progress }) => tell(status === 'recognizing text' ? { step: 'reading', part: progress } : { step: 'loading', part: progress }),
    errorHandler: () => {}, // the promise below reports it
  });
  // Stopping while it starts must still shut it down once it has.
  const stopped = new Promise<never>((_, fail) => signal.addEventListener('abort', () => fail(signal.reason as Error), { once: true }));
  const finish = () => void starting.then((worker) => worker.terminate()).catch(() => {});
  try {
    const worker = await Promise.race([starting, stopped]);
    const readPage = async (side: Gray): Promise<Read> => {
      const { data } = await Promise.race([worker.recognize(canvasOf(side), {}, { blocks: true, text: false }), stopped]);
      return (data.blocks ?? []).flatMap((block) => block.paragraphs).flatMap((paragraph) => paragraph.lines).map((line) => line.words.map(({ text, confidence, bbox }) => ({ text, confidence, ...bbox })));
    };
    // Most photos are right the first time. If little of it makes sense, the page may be
    // upside down, or lie on its side after all.
    const first = straighten(page);
    let [lines, best]: [Read, number] = [[], -1];
    const consider = async (side: Gray) => {
      const read = await readPage(side);
      const sure = sureness(read);
      if (sure > best) [lines, best] = [read, sure];
      return best >= SURE;
    };
    if (!(await consider(first.page)) && !(await consider(rotate(first.page, 180)))) {
      const other = straighten(page, !first.sideways).page;
      if (!(await consider(other))) await consider(rotate(other, 180));
    }
    return arrange(lines.map(believable));
  } finally {
    finish();
  }
}
