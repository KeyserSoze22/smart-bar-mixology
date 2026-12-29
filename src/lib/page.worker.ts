// ============================================================================
// PAGE WORKER
// Runs the work of page.ts in a thread of its own. It goes through millions of pixels
// several times, about a second on a phone, and the screen would stand still meanwhile.
//
// Workflow: reader.ts sends { id, job, args }, and gets { id, result } or { id, error }.
// ============================================================================
import './stayHere.js'; // first: it locks the worker in
import { flatten, inkOf, printArea, rotate, straighten, type Gray } from './page';

const JOBS = {
  /** Evens out the light, and says which part of the photo holds the print. */
  flatten(pixels: Uint8ClampedArray, width: number, height: number) {
    const page = flatten(pixels, width, height);
    return { page, area: printArea(inkOf(page)) };
  },
  straighten: (page: Gray, sideways?: boolean) => straighten(page, sideways),
  turnOver: (page: Gray) => rotate(page, 180),
};
export type Jobs = typeof JOBS;

interface Order {
  id: number;
  job: keyof Jobs;
  args: never[];
}
onmessage = ({ data: { id, job, args } }: MessageEvent<Order>) => {
  try {
    postMessage({ id, result: (JOBS[job] as (...list: never[]) => unknown)(...args) });
  } catch (error) {
    postMessage({ id, error: String(error) });
  }
};
