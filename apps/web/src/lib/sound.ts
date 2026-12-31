import type SignalsmithStretch from "signalsmith-stretch";

let context: AudioContext | undefined;

/** Browsers only let sound start from a click, so this is first called from one. */
export const sound = () => {
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
  return context;
};

type Shifter = Awaited<ReturnType<typeof SignalsmithStretch>>;

/** One way through to the speakers. Only one is heard at a time, except while they swap. */
interface Path {
  readonly shifter: Shifter | null;
  readonly level: GainNode;
}

interface Bus {
  /** Follows the key the listener picked. */
  readonly tuned: GainNode;
  /** For drums, which have no key. */
  readonly plain: GainNode;
  /** The drums as they are, and held back to stay in time with a shifted song. */
  readonly drums: { readonly now: GainNode; readonly held: GainNode; readonly wait: DelayNode };
  readonly original: Path;
}

let bus: Bus | undefined;

const levelAt = (output: AudioContext, value: number) => {
  const level = output.createGain();
  level.gain.value = value;
  level.connect(output.destination);
  return level;
};

/** Where the parts of a song are mixed. */
export const mixer = () => {
  if (bus) return bus;
  const output = sound();
  const [tuned, plain, wait] = [output.createGain(), output.createGain(), output.createDelay(1)];
  const drums = { now: levelAt(output, 1), held: levelAt(output, 0), wait };
  const original = { shifter: null, level: levelAt(output, 1) };
  tuned.connect(original.level);
  plain.connect(drums.now);
  plain.connect(wait).connect(drums.held);
  bus = { tuned, plain, drums, original };
  return bus;
};

/** Two, so a new key can get going unheard while the old one still plays. */
let shifters: Promise<readonly [Path, Path]> | undefined;

const openShifters = async (): Promise<readonly [Path, Path]> => {
  const { tuned, drums } = mixer();
  const output = sound();
  const { default: stretch } = await import("signalsmith-stretch");
  const open = async () => {
    const shifter = await stretch(output);
    const level = levelAt(output, 0);
    tuned.connect(shifter).connect(level);
    return { shifter, level };
  };
  const pair = [await open(), await open()] as const;
  drums.wait.delayTime.value = await pair[0].shifter.latency();
  return pair;
};

const fade = 0.04;
const pause = (seconds: number) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

const glide = ({ gain }: GainNode, value: number) => {
  const { currentTime } = sound();
  gain.cancelScheduledValues(currentTime);
  gain.setValueAtTime(gain.value, currentTime);
  gain.linearRampToValueAtTime(value, currentTime + fade);
};

let heard: Path | undefined;
let key = 0;
let wanted = 0;
let moving: Promise<void> | undefined;

/** Seconds the sound runs behind the files. Changing the key takes the shifter a moment. */
export const behind = () => (heard?.shifter ? mixer().drums.wait.delayTime.value : 0);

const move = async (semitones: number) => {
  const { drums, original } = mixer();
  const from = heard ?? original;
  let to = original;
  if (semitones !== 0) {
    shifters ??= openShifters();
    shifters.catch(() => (shifters = undefined));
    const [one, other] = await shifters;
    to = from === one ? other : one;
    await to.shifter?.schedule({ active: true, semitones });
    await pause(drums.wait.delayTime.value * 1.5);
  }
  glide(from.level, 0);
  glide(to.level, 1);
  glide(drums.now, to.shifter ? 0 : 1);
  glide(drums.held, to.shifter ? 1 : 0);
  heard = to;
  key = semitones;
  await pause(fade * 1.5);
  await from.shifter?.stop();
};

/** One change at a time, skipping any that were passed over meanwhile. */
const settle = async (): Promise<void> => {
  if (key === wanted) return;
  await move(wanted);
  await settle();
};

/** Moves everything but the drums up or down by this many semitones, at the same speed. */
export const setKey = (semitones: number) => {
  wanted = semitones;
  moving ??= settle().finally(() => (moving = undefined));
  return moving;
};

const files = import.meta.glob<string>("./assets/piano/*.m4a", {
  eager: true,
  query: "?url",
  import: "default",
});
const samples = Object.entries(files).map(([path, url]) => ({
  midi: Number(path.match(/(\d+)\.m4a$/)?.[1]),
  url,
}));
const loaded = new Map<string, Promise<AudioBuffer>>();

const sampleFor = (midi: number, output: AudioContext) => {
  const near = samples.toSorted((a, b) => Math.abs(a.midi - midi) - Math.abs(b.midi - midi))[0];
  if (!near) throw new Error("no piano samples");
  let buffer = loaded.get(near.url);
  if (!buffer) {
    buffer = fetch(near.url)
      .then((response) => response.arrayBuffer())
      .then((bytes) => output.decodeAudioData(bytes));
    buffer.catch(() => loaded.delete(near.url));
    loaded.set(near.url, buffer);
  }
  return { buffer, rate: 2 ** ((midi - near.midi) / 12) };
};

export const savesData = () => {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- not in the DOM types yet
  const { connection } = navigator as { connection?: { saveData?: boolean } };
  return connection?.saveData === true;
};

/** Fills the browser's cache, so the first key tapped answers at once. */
export const warmPiano = () => {
  if (savesData()) return;
  for (const { url } of samples) fetch(url).catch(() => null);
};

/** Plays one piano note, so a line can be checked by ear. */
export const tone = async (midi: number) => {
  const output = sound();
  const { buffer, rate } = sampleFor(midi, output);
  const source = output.createBufferSource();
  source.buffer = await buffer;
  source.playbackRate.value = rate;
  const gain = output.createGain();
  const now = output.currentTime;
  gain.gain.setValueAtTime(0.9, now);
  gain.gain.setTargetAtTime(0, now + 0.7, 0.18);
  source.connect(gain).connect(output.destination);
  source.start(now);
  source.stop(now + 2);
};
