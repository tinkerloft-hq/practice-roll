import type { NoteMode, PartNotes, Section, Song } from "./song";
import { shift } from "./song";
import { readFile } from "./store";

export type Loop = readonly [start: number, end: number];

const leads = ["wind", "plucked"];

/** Names both a stored file and a row in the parts table: "mix", "song/bass", "70/wind". */
export const channel = (owner: "song" | number, part: string) => `${owner}/${part}`;

/** One song being practised. A single audio element swaps between parts at the same moment in the song. */
export class Player {
  readonly id: string;
  song!: Song;
  hear = $state("mix");
  start = $state<number | null>(null);
  shown = $state.raw<ReadonlySet<string>>(new Set());
  mode = $state<NoteMode>("line");
  speed = $state(1);
  span = $state(10);
  view = $state(0);
  loop = $state.raw<Loop | null>(null);
  drag = $state.raw<Loop | null>(null);
  time = $state(0);
  playing = $state(false);

  readonly section = $derived(this.song.sections.find((s) => s.start === this.start));
  readonly notes = $derived.by(() => {
    const found = new Map<string, PartNotes>();
    for (const part of this.song.parts)
      if (part.notes) found.set(channel("song", part.id), part.notes);
    for (const part of this.section?.parts ?? [])
      if (part.notes && this.section)
        found.set(channel(this.section.start, part.id), shift(part.notes, this.section.start));
    return found;
  });

  private readonly audio = new Audio();
  private readonly onError: () => void;
  private offset = 0;
  private url: string | undefined;
  private frame = 0;
  private request = 0;

  constructor(song: Song, onError: () => void) {
    this.id = song.id;
    this.song = $state.raw(song);
    this.onError = onError;
    this.start = song.sections[0]?.start ?? null;
    this.shown = this.defaults();
    this.audio.preload = "auto";
    this.audio.addEventListener("play", () => {
      this.playing = true;
      this.follow();
    });
    this.audio.addEventListener("pause", () => (this.playing = false));
    this.audio.addEventListener("ended", () => {
      if (this.loop) void this.play();
    });
    // Animation frames stop in a hidden tab; this keeps loops going there.
    this.audio.addEventListener("timeupdate", () => {
      if (document.hidden) this.tick();
    });
    if (this.start !== null) this.frameSection(this.start);
    void this.load(this.start ?? 0, false);
  }

  destroy() {
    this.request++;
    cancelAnimationFrame(this.frame);
    this.audio.pause();
    this.audio.removeAttribute("src");
    if (this.url) URL.revokeObjectURL(this.url);
  }

  async play() {
    if (this.loop && (this.time < this.loop[0] || this.time >= this.loop[1]))
      this.seek(this.loop[0]);
    try {
      await this.audio.play();
    } catch (cause) {
      if (!(cause instanceof DOMException && cause.name === "AbortError")) this.onError();
    }
  }

  toggle() {
    if (this.playing) this.audio.pause();
    else void this.play();
  }

  setSpeed(speed: number) {
    this.speed = speed;
    this.audio.playbackRate = speed;
  }

  setSpan(span: number) {
    this.span = span;
    this.view = Math.max(0, this.time - span / 4);
  }

  show(id: string, on: boolean) {
    const next = new Set(this.shown);
    if (on) next.add(id);
    else next.delete(id);
    this.shown = next;
  }

  listen(id: string) {
    this.hear = id;
    void this.load(this.time, this.playing);
  }

  choose(start: number) {
    const part = this.hear.split("/")[1];
    const wasClose = this.hearing() !== undefined;
    this.start = start;
    this.shown = this.defaults();
    if (wasClose)
      this.hear =
        part && this.section?.parts.some((p) => p.id === part) ? channel(start, part) : "mix";
    this.frameSection(start);
    void this.load(start, this.playing);
  }

  seek(to: number) {
    const time = Math.max(0, Math.min(to, this.song.duration - 0.05));
    const section = this.hearing();
    if (section && (time < section.start || time >= section.start + section.seconds)) {
      this.hear = "mix";
      void this.load(time, this.playing);
      return;
    }
    this.audio.currentTime = time - this.offset;
    this.time = time;
  }

  /** The section whose close split is playing, if one is. */
  private hearing(): Section | undefined {
    const owner = this.hear.split("/")[0];
    return this.song.sections.find((s) => String(s.start) === owner);
  }

  private frameSection(start: number) {
    const seconds = this.song.sections.find((s) => s.start === start)?.seconds ?? 0;
    this.view = start;
    this.loop = [start, Math.min(start + seconds, this.song.duration)];
  }

  private defaults(): ReadonlySet<string> {
    const { section, song } = this;
    const has = (id: string) => song.parts.some((p) => p.id === id && p.notes);
    const whole = (...ids: string[]) => ids.filter(has).map((id) => channel("song", id));
    if (!section) return new Set(whole("other", "bass"));
    const close = section.parts.map((p) => p.id);
    const lead = leads.filter((id) => close.includes(id));
    const chosen = lead.length > 0 ? lead : close.slice(0, 1);
    return new Set([...chosen.map((id) => channel(section.start, id)), ...whole("bass")]);
  }

  private async load(at: number, playing: boolean) {
    const request = ++this.request;
    const section = this.hearing();
    let time = at;
    if (section) {
      const end = section.start + section.seconds;
      if (time < section.start || time >= end - 0.05) time = section.start;
      if (!this.loop || this.loop[0] < section.start || this.loop[1] > end)
        this.loop = [section.start, end];
    }
    const blob = await readFile(this.id, this.hear).catch(() => undefined);
    if (request !== this.request) return;
    if (!blob) {
      this.onError();
      return;
    }
    this.offset = section?.start ?? 0;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = URL.createObjectURL(blob);
    this.audio.src = this.url;
    this.audio.currentTime = time - this.offset;
    this.audio.playbackRate = this.speed;
    this.time = time;
    this.keepInView();
    if (playing) await this.play();
  }

  private follow() {
    cancelAnimationFrame(this.frame);
    const step = () => {
      if (!this.playing) return;
      this.tick();
      this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  private tick() {
    this.time = this.offset + this.audio.currentTime;
    if (this.loop && !this.drag && (this.time >= this.loop[1] || this.time < this.loop[0] - 0.2)) {
      this.audio.currentTime = this.loop[0] - this.offset;
      this.time = this.loop[0];
    }
    this.keepInView();
  }

  private keepInView() {
    if (this.drag || (this.time >= this.view && this.time < this.view + this.span)) return;
    this.view = this.loop && this.loop[1] - this.loop[0] <= this.span ? this.loop[0] : this.time;
  }
}
