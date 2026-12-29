// ============================================================================
// PDF MENUS
// Most restaurants put their menu online as a PDF. Many contain the text itself, which
// is taken as it is: faster than reading a picture, and without misread letters. Pages
// that are only a picture, such as a scan, are drawn and then read like a photo.
//
// The library (PDF.js, Apache 2.0) is fetched from this site when the first PDF is
// opened. It runs in a worker of its own, and scripts inside a PDF are never run.
//
// Workflow: openPdf() starts it, page() gives the text or a picture of one page.
// ============================================================================
import type * as PdfJs from 'pdfjs-dist';
import { inReadingOrder, type Word } from './columns';
import { ingredientsIn } from './menuText';

/** The PDF asks for a password. */
export class LockedPdf extends Error {}
/** A menu is a few pages. More is a whole book of wines. */
export const MAX_PAGES = 12;
/** A larger picture inside a PDF is left out: a small file can unpack into one that fills the memory. */
const MOST_PIXELS = 100_000_000;

/** One piece of text as the library gives it, with its place counted from the top left. */
export interface Piece {
  text: string;
  x: number;
  /** The line the letters stand on. */
  y: number;
  width: number;
  height: number;
}

// --- From pieces to lines -------------------------------------------------------
/** "S M O K E   S I G N A L", as designers like it, becomes "SMOKE SIGNAL". */
function joinSpaced(line: Word[]): Word[] {
  const single = line.filter((w) => /^\p{L}$/u.test(w.text)).length;
  if (single < 4 || single < line.length * 0.7) return line;
  const gaps = line.slice(1).map((w, i) => w.x0 - line[i]!.x1).sort((a, b) => a - b);
  const usual = gaps[Math.floor(gaps.length / 3)]!;
  const joined: Word[] = [];
  line.forEach((w, i) => {
    const last = joined.at(-1);
    if (last && w.x0 - line[i - 1]!.x1 < usual + (w.y1 - w.y0) * 0.2) Object.assign(last, { text: last.text + w.text, x1: w.x1 });
    else joined.push({ ...w });
  });
  return joined;
}

/** Words that stand on the same line, from left to right, and lines from top to bottom. */
export function linesOf(pieces: Piece[]): Word[][] {
  const lines: { y: number; words: Word[] }[] = [];
  for (const { text, x, y, width, height } of [...pieces].sort((a, b) => a.y - b.y)) {
    const words: Word[] = [];
    for (const match of text.matchAll(/\S+/g)) {
      const [from, to] = [match.index, match.index + match[0].length];
      words.push({ text: match[0], x0: x + (width * from) / text.length, x1: x + (width * to) / text.length, y0: y - height, y1: y });
    }
    if (!words.length) continue;
    const line = lines.findLast((l) => Math.abs(l.y - y) < height * 0.35);
    // Bold print is sometimes faked by printing the same words twice.
    if (line?.words.some((w) => w.text === words[0]!.text && Math.abs(w.x0 - words[0]!.x0) < height * 0.2)) continue;
    if (line) line.words.push(...words.map((w) => ({ ...w, y1: line.y })));
    else lines.push({ y, words });
  }
  return lines.map(({ words }) => joinSpaced(words.sort((a, b) => a.x0 - b.x0)));
}

/** The menu itself, and not only a page number, an address or unreadable codes. */
const isText = (pieces: Piece[]): boolean => {
  const text = pieces.map((p) => p.text).join(' ');
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  return (letters >= 40 || ingredientsIn(text) > 1) && letters > text.replace(/\s/g, '').length * 0.5;
};

// --- The library ----------------------------------------------------------------
export interface Pdf {
  pages: number;
  /** The words of a page, or a picture of it when it holds no text. */
  page: (number: number) => Promise<{ lines: string[] } | { picture: HTMLCanvasElement }>;
  close: () => void;
}

/** `side` is the longest side of the pictures of pages without text. */
export async function openPdf(file: Blob, side: number): Promise<Pdf> {
  const folder = new URL(__PDF_PATH__, document.baseURI.split('#')[0]).href;
  const [data, pdfjs] = await Promise.all([file.arrayBuffer(), import(/* @vite-ignore */ `${folder}pdf.js`) as Promise<typeof PdfJs>]);
  // Started here, because in the iPhone app the library mistakes its own site for another.
  const port = new Worker(`${folder}pdf.worker.js`, { type: 'module' });
  const worker = pdfjs.PDFWorker.create({ port });
  const task = pdfjs.getDocument({ data, worker, wasmUrl: folder, verbosity: pdfjs.VerbosityLevel.ERRORS, enableXfa: false, maxImageSize: MOST_PIXELS });
  const close = () => {
    void task.destroy().catch(() => {}).finally(() => {
      worker.destroy();
      port.terminate();
    });
  };
  try {
    const pdf = await task.promise;
    return {
      pages: Math.min(pdf.numPages, MAX_PAGES),
      close,
      async page(number) {
        const page = await pdf.getPage(number);
        const { items } = await page.getTextContent();
        const sheet = page.getViewport({ scale: 1 });
        const pieces = items.flatMap((item): Piece[] => {
          if (!('str' in item)) return [];
          const [a, b, c, d, x, y] = pdfjs.Util.transform(sheet.transform, item.transform) as [number, number, number, number, number, number];
          // Text that runs up the side of the page is decoration.
          return a > 0 && Math.abs(b) < a * 0.2 ? [{ text: item.str, x, y, width: item.width, height: Math.hypot(c, d) }] : [];
        });
        if (isText(pieces)) return { lines: inReadingOrder(linesOf(pieces)).map((line) => line.text) };
        const viewport = page.getViewport({ scale: side / Math.max(sheet.width, sheet.height) });
        const picture = document.createElement('canvas');
        picture.width = Math.ceil(viewport.width);
        picture.height = Math.ceil(viewport.height);
        await page.render({ canvas: picture, viewport, background: '#fff' }).promise;
        return { picture };
      },
    };
  } catch (error) {
    close();
    throw error instanceof Error && error.name === 'PasswordException' ? new LockedPdf() : error;
  }
}
