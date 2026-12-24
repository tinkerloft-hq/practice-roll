let context: AudioContext | undefined;

/** Browsers only let sound start from a click, so this is first called from one. */
export const sound = () => {
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
  return context;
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
