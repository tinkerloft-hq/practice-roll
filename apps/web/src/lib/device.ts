import { lead } from "./align";
import { decode, Encoder, rate, type Stereo } from "./audio";
import { EngineError, type Progress } from "./engine";
import { Loudness } from "./loudness";
import type { SongSplit } from "./song";

const longest = 12 * 60;
/** Decibels below the song. Quieter parts go into `other`, as in the engine. */
const quiet = -28;
const order = ["vocals", "bass", "other", "guitar", "piano", "drums"];
const kbps = 160;

type Reply =
  | { readonly type: "alive" }
  | {
      readonly type: "model";
      readonly ok: boolean;
      readonly loaded: boolean;
      readonly text: string;
    }
  | { readonly type: "download"; readonly done: number; readonly total: number }
  | {
      readonly type: "progress";
      readonly done: number;
      readonly total: number;
      readonly secs: number;
    }
  | {
      readonly type: "segment";
      readonly start: number;
      readonly stems: ReadonlyArray<readonly [id: string, left: Float32Array, right: Float32Array]>;
    }
  | { readonly type: "done" }
  | { readonly type: "error"; readonly text: string }
  | { readonly type: "status" | "log" };

const read = async (file: Blob) => {
  try {
    return await decode(file);
  } catch (cause) {
    throw new EngineError("audio", cause);
  }
};

/** A part while it is being written: its file, and how loud it is. */
class Part {
  readonly loudness: Loudness;
  readonly encoder: Encoder;
  private constructor(length: number, encoder: Encoder) {
    this.loudness = new Loudness(length);
    this.encoder = encoder;
  }
  static async open(length: number, bitrate = kbps) {
    return new Part(length, await Encoder.open(bitrate));
  }
  async add(sound: Stereo, start: number) {
    this.loudness.add(sound, start);
    await this.encoder.add(sound);
  }
}

/** Files added together, moved later by `delay` samples. */
const sum = async (files: ReadonlyArray<Blob>, length: number, delay: number): Promise<Stereo> => {
  const total: Stereo = [new Float32Array(length), new Float32Array(length)];
  for (const file of files) {
    // oxlint-disable-next-line no-await-in-loop -- one at a time, since each is a whole song of samples
    const sound = await decode(file);
    for (const side of [0, 1] as const) {
      const from = sound[side];
      const to = total[side];
      for (let i = Math.max(0, delay); i < length; i++)
        to[i] = (to[i] ?? 0) + (from[i - delay] ?? 0);
    }
  }
  return total;
};

const separate = async (
  mix: Stereo,
  parts: ReadonlyMap<string, Part>,
  onProgress: (progress: Progress) => void,
) => {
  const worker = new Worker(new URL("./splitter/worker.ts", import.meta.url), { type: "module" });
  let writing = Promise.resolve();
  const write = async ({ stems, start }: Extract<Reply, { type: "segment" }>) => {
    await Promise.all(
      stems.map(async ([id, ...sound]) => {
        await parts.get(id)?.add(sound, start);
      }),
    );
  };
  let began = 0;
  try {
    await new Promise<void>((resolve, reject) => {
      const ask = (message: object, transfer: Transferable[] = []) =>
        worker.postMessage(message, transfer);
      const start = () => {
        began = performance.now();
        onProgress({ step: "splitting", done: 0, left: null });
        const [left, right] = mix.map((side) => side.slice());
        if (left && right) ask({ type: "separate", left, right }, [left.buffer, right.buffer]);
      };
      let asked = false;
      const heard = (reply: Reply) => {
        switch (reply.type) {
          case "alive":
            return ask({ type: "init" });
          case "model":
            if (reply.loaded) return start();
            if (asked) return reject(new EngineError("device", reply.text));
            asked = true;
            onProgress({ step: "model", done: 0 });
            return ask({ type: "download" });
          case "download":
            return onProgress({ step: "model", done: reply.done / (reply.total || 1) });
          case "progress": {
            const spent = (performance.now() - began) / 1000;
            const left =
              reply.done > 0 && reply.done < reply.total
                ? (spent / reply.done) * (reply.total - reply.done)
                : null;
            return onProgress({ step: "splitting", done: reply.done / reply.total, left });
          }
          case "segment":
            writing = writing.then(() => write(reply));
            writing.catch(reject);
            return undefined;
          case "done":
            return resolve();
          case "error":
            return reject(new EngineError("device", reply.text));
          default:
            return undefined;
        }
      };
      worker.addEventListener("message", ({ data }: MessageEvent<Reply>) => heard(data));
      worker.addEventListener("error", (event) => reject(new EngineError("device", event.message)));
    });
    await writing;
  } finally {
    worker.terminate();
  }
};

/** The quick split, on the visitor's own computer. Same result as the engine's, without notes or a scale. */
export const splitHere = async (file: Blob, onProgress: (progress: Progress) => void) => {
  const mix = await read(file);
  const [{ length }] = mix;
  if (length > longest * rate) throw new EngineError("too_long");
  if (length < rate) throw new EngineError("audio");
  const song = await Part.open(length, 192);
  await song.add(mix, 0);
  const whole = await song.encoder.finish();
  const files = new Map([["mix", whole]]);

  const parts = new Map(
    await Promise.all(order.map(async (id) => [id, await Part.open(length)] as const)),
  );
  await separate(mix, parts, onProgress);

  const written = await Promise.all(
    [...parts].map(async ([id, { loudness, encoder }]) => {
      const level = loudness.level(song.loudness);
      return { id, level, shape: loudness.shape, blob: await encoder.finish() };
    }),
  );
  const faint = written.filter(({ id, level }) => id !== "other" && level <= quiet);
  const heard = written.filter((part) => !faint.includes(part));
  const rest = heard.find(({ id }) => id === "other");
  if (rest && faint.length > 0) {
    const [copy] = await decode(whole);
    const all = await sum(
      [rest, ...faint].map(({ blob }) => blob),
      length,
      lead(mix[0], copy),
    );
    const folded = await Part.open(length);
    await folded.add(all, 0);
    rest.level = folded.loudness.level(song.loudness);
    rest.shape = folded.loudness.shape;
    rest.blob = await folded.encoder.finish();
  }
  const shown = heard.filter(({ id, level }) => id !== "other" || level > quiet);
  for (const { id, blob } of shown) files.set(id, blob);
  const split: SongSplit = {
    duration: Math.round((100 * length) / rate) / 100,
    shape: song.loudness.shape,
    scale: null,
    parts: shown.map(({ id, level, shape }) => ({ id, level, shape, notes: null })),
  };
  return { split, files };
};
