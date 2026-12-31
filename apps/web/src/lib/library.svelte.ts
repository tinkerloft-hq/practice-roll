import { SvelteMap } from "svelte/reactivity";
import { about, type About, EngineError, type Progress, type Reason } from "./engine";
import { splitSection, splitSong } from "./engine";
import { count } from "./count";
import { canSplitHere } from "./gpu";
import { type Song, titleFrom } from "./song";
import { listSongs, readFile, removeSong, saveSong } from "./store";

export type Trouble = Reason | "storage" | "play";
export type SectionJob = Progress | { readonly step: "failed" };

const troubleFrom = (cause: unknown): Trouble => {
  console.error(cause);
  if (cause instanceof EngineError) return cause.reason;
  if (cause instanceof DOMException) return "storage";
  return "split";
};

/** The songs kept in this browser, and the splits under way. */
export class Library {
  songs = $state.raw<ReadonlyArray<Song>>([]);
  adding = $state.raw<{
    readonly title: string;
    readonly here: boolean;
    readonly progress: Progress;
  } | null>(null);
  trouble = $state<Trouble | null>(null);
  engine = $state.raw<About | null>(null);
  /** Whether this computer can split songs itself, and whether it should. */
  able = $state(false);
  here = $state(false);
  /** The song that ran into the daily limit, kept so it can be split here instead. */
  refused = $state.raw<File | null>(null);
  readonly sections = new SvelteMap<string, SectionJob>();

  async load() {
    try {
      this.songs = await listSongs();
    } catch {
      this.trouble = "storage";
    }
    this.remember();
  }

  async look() {
    this.able = await canSplitHere();
    this.here = this.able && localStorage.getItem("split") === "here";
  }

  choose(here: boolean) {
    this.here = here;
    localStorage.setItem("split", here ? "here" : "online");
  }

  async reach() {
    try {
      this.engine = await about();
    } catch {
      // A first visit can still try the demo, so it only hears about this when adding a song.
      if (this.songs.length > 0) this.trouble ??= "engine";
    }
  }

  job(song: string, start: number) {
    return this.sections.get(`${song}/${start}`);
  }

  startsUnderWay(song: string) {
    return [...this.sections.keys()]
      .filter((key) => key.startsWith(`${song}/`))
      .map((key) => Number(key.slice(song.length + 1)));
  }

  async add(file: File) {
    if (this.adding) return null;
    this.trouble = null;
    this.refused = null;
    const { here } = this;
    const title = titleFrom(file.name);
    const report = (progress: Progress) => (this.adding = { title, here, progress });
    report(here ? { step: "working" } : { step: "sending" });
    count(here ? "split-here" : "split-online");
    try {
      const { split, files } = here
        ? await (await import("./device")).splitHere(file, report)
        : await splitSong(file, report);
      const song: Song = {
        ...split,
        id: crypto.randomUUID(),
        title,
        added: Date.now(),
        home: null,
        sections: [],
      };
      const stored = new Map<string, Blob>([["original", file]]);
      for (const [name, blob] of files) stored.set(name === "mix" ? name : `song/${name}`, blob);
      await saveSong(song, stored);
      this.songs = [song, ...this.songs];
      this.remember();
      count(here ? "done-here" : "done-online");
      return song.id;
    } catch (cause) {
      this.trouble = troubleFrom(cause);
      if (this.trouble === "quota" && this.able) this.refused = file;
      count(`failed-${this.trouble}`);
      return null;
    } finally {
      this.adding = null;
    }
  }

  async split(id: string, start: number) {
    const key = `${id}/${start}`;
    const running = this.sections.get(key);
    if (running && running.step !== "failed") return false;
    this.trouble = null;
    this.sections.set(key, { step: "sending" });
    count("section");
    try {
      const original = await readFile(id, "original");
      if (!original) throw new EngineError("audio");
      const { split, files } = await splitSection(original, start, (progress) =>
        this.sections.set(key, progress),
      );
      await this.change(
        id,
        (song) => ({
          ...song,
          sections: [...song.sections.filter((s) => s.start !== start), split].toSorted(
            (a, b) => a.start - b.start,
          ),
        }),
        new Map([...files].map(([name, blob]) => [`${start}/${name}`, blob])),
      );
      this.sections.delete(key);
      return true;
    } catch (cause) {
      this.trouble = troubleFrom(cause);
      this.sections.set(key, { step: "failed" });
      return false;
    }
  }

  async setHome(id: string, home: number) {
    try {
      await this.change(id, (song) => ({ ...song, home }));
    } catch {
      this.trouble = "storage";
    }
  }

  async remove(id: string) {
    await removeSong(id);
    this.songs = this.songs.filter((song) => song.id !== id);
    this.remember();
  }

  /** app.html reads this before anything is drawn, to know whether to show the first-visit page. */
  private remember() {
    if (this.songs.length > 0) localStorage.setItem("songs", "yes");
    else localStorage.removeItem("songs");
    document.documentElement.classList.remove("returning");
  }

  private async change(id: string, edit: (song: Song) => Song, files?: ReadonlyMap<string, Blob>) {
    const song = this.songs.find((s) => s.id === id);
    if (!song) return;
    const next = edit(song);
    await saveSong(next, files);
    this.songs = this.songs.map((s) => (s.id === id ? edit(s) : s));
  }
}
