// ============================================================================
// PHOTO TEXT WORKER
// Runs the two networks that read labels in a thread of its own, because they keep the
// processor busy for seconds. ONNX Runtime (Microsoft, MIT) does the arithmetic. All files
// come from this site or app, and the photo stays here.
//
// Workflow: reader.ts sends { folder } once and then photos, one at a time. Answers are
// { ready }, { part } and { lines } while a photo is read, { done }, or { error }.
// ============================================================================
import './stayHere.js'; // first: it locks the worker in
import * as ort from 'onnxruntime-web/wasm';
import { readPhoto, type Input, type Networks, type Photo, type ReadLine } from './photoText';

export type Order = { folder: string } | { photo: Photo };
export type Answer = { ready: true } | { part: number } | { lines: ReadLine[] } | { done: true } | { error: string };
const answer = (message: Answer) => postMessage(message);

// --- Starting -----------------------------------------------------------------
async function start(folder: string): Promise<Networks> {
  const load = async (name: string) => {
    const response = await fetch(folder + name);
    if (!response.ok) throw new Error(`${name}: ${response.status}`);
    return new Uint8Array(await response.arrayBuffer());
  };
  const [engine, find, read, letters] = await Promise.all(['engine.wasm', 'find.onnx', 'read.onnx', 'letters.txt'].map(load)) as [Uint8Array, Uint8Array, Uint8Array, Uint8Array];
  ort.env.wasm.wasmBinary = engine;
  ort.env.wasm.numThreads = 1; // more would need headers that the website's host cannot send
  ort.env.logLevel = 'error';
  const options = { executionProviders: ['wasm'], logSeverityLevel: 3 } as const;
  const run = async (network: ort.InferenceSession, { data, width, height }: Input) => {
    const out = await network.run({ [network.inputNames[0]!]: new ort.Tensor('float32', data, [1, 3, height, width]) });
    return out[network.outputNames[0]!]!.data as Float32Array;
  };
  // One after the other: the engine cannot start twice at once.
  const finder = await ort.InferenceSession.create(find, options);
  const reader = await ort.InferenceSession.create(read, options);
  return {
    find: (input) => run(finder, input),
    read: (input) => run(reader, input),
    letters: ['', ...new TextDecoder().decode(letters).trimEnd().split('\n'), ' '],
  };
}

// --- Reading --------------------------------------------------------------------
let networks: Promise<Networks> | null = null;
onmessage = async ({ data }: MessageEvent<Order>) => {
  try {
    if ('folder' in data) {
      await (networks = start(data.folder));
      answer({ ready: true });
    } else {
      await readPhoto(data.photo, await networks!, (part) => answer({ part }), (lines) => answer({ lines }));
      answer({ done: true });
    }
  } catch (error) {
    answer({ error: String(error) });
  }
};
