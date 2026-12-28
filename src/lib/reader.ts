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

import { arrange } from './columns';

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

/** Side of the squares whose average brightness stands for the paper around a letter. */
const CELL = 48;

/**
 * Evens out the light. Each pixel is compared with the average brightness around it,
 * so a shadow or a dim corner no longer matters, and light text on a dark page becomes
 * dark text on a light one.
 *
 * The averages are worked out here and not by shrinking the picture on a canvas:
 * Safari skips pixels when it shrinks that far, which left the page blotchy.
 */
export function flatten(pixels: Uint8ClampedArray, width: number, height: number): void {
  const gray = new Float32Array(width * height);
  const [across, down] = [Math.ceil(width / CELL), Math.ceil(height / CELL)];
  const cells = new Float32Array(across * down);
  const count = new Uint32Array(across * down);
  let sum = 0;
  for (let y = 0, i = 0; y < height; y++) {
    const row = Math.floor(y / CELL) * across;
    for (let x = 0; x < width; x++, i++) {
      const light = pixels[i * 4]! * 0.3 + pixels[i * 4 + 1]! * 0.59 + pixels[i * 4 + 2]! * 0.11;
      const cell = row + Math.floor(x / CELL);
      gray[i] = light;
      cells[cell]! += light;
      count[cell]!++;
      sum += light;
    }
  }
  for (let c = 0; c < cells.length; c++) cells[c]! /= count[c]!;
  const dark = sum / gray.length < 110;

  for (let y = 0, i = 0; y < height; y++) {
    // Between the middles of four squares the average changes gradually.
    const v = Math.min(down - 1, Math.max(0, (y + 0.5) / CELL - 0.5));
    const [top, bottom] = [Math.floor(v) * across, Math.min(down - 1, Math.floor(v) + 1) * across];
    const lower = v % 1;
    for (let x = 0; x < width; x++, i++) {
      const u = Math.min(across - 1, Math.max(0, (x + 0.5) / CELL - 0.5));
      const [left, right, further] = [Math.floor(u), Math.min(across - 1, Math.floor(u) + 1), u % 1];
      const above = cells[top + left]! * (1 - further) + cells[top + right]! * further;
      const below = cells[bottom + left]! * (1 - further) + cells[bottom + right]! * further;
      let light = gray[i]!;
      let page = above * (1 - lower) + below * lower;
      if (dark) [light, page] = [255 - light, 255 - page];
      // Text covers part of its surroundings, so the page itself is a little lighter than they are.
      pixels[i * 4] = pixels[i * 4 + 1] = pixels[i * 4 + 2] = (light / Math.max(page * 1.05, 1)) * 235;
    }
  }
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

async function prepare(photo: Blob, onPicture: (preview: HTMLCanvasElement) => void): Promise<HTMLCanvasElement> {
  const { picture, width, height, close } = await open(photo);
  onPicture(copyOf(picture, width, height));
  const scale = Math.min(LONG_SIDE / Math.max(width, height), Math.max(1, SHORT_SIDE / Math.min(width, height)));
  const [w, h] = [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) throw new Error('No canvas');
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, w, h);
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(picture, 0, 0, w, h);
  close();
  const page = pen.getImageData(0, 0, w, h);
  flatten(page.data, w, h);
  pen.putImageData(page, 0, 0);
  return canvas;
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
    const { data } = await Promise.race([worker.recognize(page, {}, { blocks: true, text: false }), stopped]);
    const lines = (data.blocks ?? []).flatMap((block) => block.paragraphs).flatMap((paragraph) => paragraph.lines);
    // Specks and table edges come out as words the engine itself does not believe in.
    return arrange(lines.map((line) => line.words.filter((w) => w.confidence > 25).map((w) => ({ text: w.text, ...w.bbox }))));
  } finally {
    finish();
  }
}
