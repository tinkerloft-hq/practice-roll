import { mixer, sound } from "./sound";

export interface DeckFile {
  readonly id: string;
  readonly src: string;
  /** Where in the song this file begins. */
  readonly offset: number;
}

interface Track {
  readonly id: string;
  readonly offset: number;
  readonly audio: HTMLAudioElement;
  readonly gain: GainNode;
}

const ready = ({ seeking, readyState, currentTime, duration }: HTMLAudioElement) =>
  !seeking &&
  (readyState >= HTMLMediaElement.HAVE_FUTURE_DATA ||
    (readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && currentTime > duration - 0.2));

const settled = (audio: HTMLAudioElement) =>
  new Promise<void>((resolve, reject) => {
    const done = new AbortController();
    const look = () => {
      if (audio.error) reject(new Error("unplayable", { cause: audio.error }));
      else if (ready(audio)) resolve();
      else return;
      done.abort();
    };
    for (const event of ["loadeddata", "seeked", "canplay", "error"])
      audio.addEventListener(event, look, { signal: done.signal });
    look();
  });

/**
 * The song and its parts, playing in step. Browsers keep media elements in time with each other
 * when they are lined up while paused and then started together, which is what `cue` is for.
 */
export class Deck {
  private readonly tracks: ReadonlyArray<Track>;
  private readonly output = sound();

  constructor(files: ReadonlyArray<DeckFile>, onTick: () => void, onEnd: () => void) {
    this.tracks = files.map(({ id, src, offset }) => {
      const audio = new Audio(src);
      audio.preload = "auto";
      const gain = this.output.createGain();
      gain.gain.value = 0;
      const { tuned, plain } = mixer();
      this.output
        .createMediaElementSource(audio)
        .connect(gain)
        .connect(id === "drums" ? plain : tuned);
      return { id, offset, audio, gain };
    });
    this.lead?.audio.addEventListener("timeupdate", onTick);
    this.lead?.audio.addEventListener("ended", onEnd);
  }

  private get lead() {
    return this.tracks[0];
  }

  get time() {
    return this.lead ? this.lead.audio.currentTime + this.lead.offset : 0;
  }

  async cue(time: number) {
    this.pause();
    for (const { audio, offset } of this.tracks) audio.currentTime = Math.max(0, time - offset);
    await Promise.all(this.tracks.map(({ audio }) => settled(audio)));
  }

  async play() {
    sound();
    await Promise.all(this.tracks.map(({ audio }) => audio.play()));
  }

  pause() {
    for (const { audio } of this.tracks) audio.pause();
  }

  speed(rate: number) {
    for (const { audio } of this.tracks) audio.playbackRate = rate;
  }

  mix(volume: (id: string) => number) {
    for (const { id, gain } of this.tracks)
      gain.gain.setTargetAtTime(volume(id), this.output.currentTime, 0.012);
  }

  destroy() {
    for (const { audio, gain } of this.tracks) {
      audio.pause();
      if (audio.src.startsWith("blob:")) URL.revokeObjectURL(audio.src);
      audio.removeAttribute("src");
      gain.disconnect();
    }
  }
}
