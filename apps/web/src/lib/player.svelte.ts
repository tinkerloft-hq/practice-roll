import { Deck, type DeckFile } from "./deck";
import { leadOf, partsAt, type Section, sectionAt, type Song, trackOf, transpose } from "./song";
import { behind, setKey } from "./sound";

export type Range = readonly [start: number, end: number];

/** Finds the address of one of a song's files: "mix", "song/bass", "70/wind". */
export type FileAddress = (name: string) => Promise<string>;

const fullMix = "mix";
/** Seconds ahead to open the next split's files, so the change over is not heard as a gap. */
const warmUp = 4;

/** What a part's file is called: under "song" for the whole song, or the second its close split starts at. */
export const partFile = (id: string, owner: Section | null | undefined) =>
  `${owner?.start ?? "song"}/${id}`;

/** One song being practised: where it is, which parts sound, and which part's notes are in front. */
export class Player {
  readonly id: string;
  song!: Song;
  time = $state(0);
  playing = $state(false);
  speed = $state(1);
  /** Semitones up or down from the recording. */
  key = $state(0);
  loop = $state.raw<Range>([0, 0]);
  looping = $state(false);
  wanted = $state<string | null>(null);
  muted = $state.raw<ReadonlySet<string>>(new Set());
  alone = $state.raw<ReadonlySet<string>>(new Set());
  volumes = $state.raw<Readonly<Record<string, number>>>({});

  readonly section = $derived(sectionAt(this.song, this.time));
  readonly parts = $derived(partsAt(this.song, this.section?.start ?? this.time));
  /** The stretch of song the parts on show cover. */
  readonly stretch = $derived<Range>(
    this.section
      ? [this.section.start, this.section.start + this.section.seconds]
      : [0, this.song.duration],
  );
  readonly selected = $derived(
    this.parts.find((p) => p.id === this.wanted && p.notes)?.id ?? leadOf(this.parts),
  );
  /** The song as it sounds in the chosen key, for anything that names its notes. */
  readonly heard = $derived(transpose(this.song, this.key));
  readonly tracks = $derived(
    new Map(
      [...new Set([this.song, ...this.song.sections].flatMap((s) => s.parts.map((p) => p.id)))].map(
        (id) => [id, trackOf(this.heard, id)],
      ),
    ),
  );

  readonly address: FileAddress;
  private readonly onError: () => void;
  /** One deck for the quick split (null) and one for each close split, opened when first needed. */
  private readonly decks = new Map<Section | null, Promise<Deck>>();
  private deck: { readonly owner: Section | null; readonly deck: Deck } | null = null;
  /** Whether sound is coming out. Trails `playing` while files load. */
  moving = $state(false);
  private frame = 0;
  private request = 0;
  /** Where the files were last started from. */
  private from = 0;
  /** Whether the parts are going through the shifter, or are about to. */
  private shifted = false;

  constructor(first: Song, address: FileAddress, onError: () => void) {
    this.id = first.id;
    this.song = $state.raw(first);
    this.address = address;
    this.onError = onError;
    this.time = first.sections[0]?.start ?? 0;
    this.loop = [this.time, Math.min(this.time + 8, first.duration)];
  }

  destroy() {
    this.halt();
    if (this.key !== 0) setKey(0).catch(() => null);
    for (const deck of this.decks.values()) void deck.then((d) => d.destroy()).catch(() => null);
  }

  audible(id: string) {
    return this.alone.size > 0 ? this.alone.has(id) : !this.muted.has(id);
  }

  volume(id: string) {
    return this.volumes[id] ?? 1;
  }

  setVolume(id: string, volume: number) {
    this.volumes = { ...this.volumes, [id]: volume };
    this.balance();
  }

  toggleMute(id: string) {
    this.muted = this.muted.symmetricDifference(new Set([id]));
    this.balance();
  }

  toggleAlone(id: string) {
    this.alone = this.alone.symmetricDifference(new Set([id]));
    this.balance();
  }

  setSpeed(speed: number) {
    this.speed = speed;
    this.deck?.deck.speed(speed);
  }

  setKey(semitones: number) {
    this.key = semitones;
    if (semitones !== 0) this.shifted = true;
    this.balance();
    void this.shift(semitones);
  }

  private async shift(semitones: number) {
    try {
      await setKey(semitones);
      this.shifted = this.key !== 0;
      this.balance();
    } catch {
      this.onError();
    }
  }

  toggle() {
    if (this.playing) this.halt();
    else void this.play();
  }

  halt() {
    this.request++;
    cancelAnimationFrame(this.frame);
    this.playing = false;
    this.moving = false;
    this.deck?.deck.pause();
  }

  async play() {
    const request = ++this.request;
    this.playing = true;
    this.moving = false;
    const [from, to] = this.loop;
    if (this.looping && (this.time < from || this.time >= to)) this.time = from;
    if (this.time >= this.song.duration - 0.1) this.time = 0;
    try {
      await this.start(request, this.time);
    } catch {
      if (request !== this.request) return;
      this.halt();
      this.onError();
    }
  }

  /** Goes there and keeps playing if it was. Leaving the loop switches it off. */
  seek(to: number) {
    this.time = Math.max(0, Math.min(to, this.song.duration));
    const [start, end] = this.loop;
    if (this.time < start - 0.05 || this.time > end + 0.05) this.looping = false;
    if (this.playing) void this.play();
  }

  repeat(range: Range) {
    this.loop = range;
    this.looping = true;
    if (this.time >= range[0] && this.time < range[1]) return;
    this.time = range[0];
    if (this.playing) void this.play();
  }

  toggleLoop() {
    if (this.looping) this.looping = false;
    else this.repeat(this.loop);
  }

  /**
   * Parts of an untouched mix come from the song itself, which sounds better than adding them up.
   * In another key they are added up, so that the drums can stay as they are.
   */
  private balance() {
    const ids = this.parts.map((p) => p.id);
    const untouched = !this.shifted && ids.every((id) => this.audible(id) && this.volume(id) === 1);
    this.deck?.deck.mix((id) => {
      if (id === fullMix) return untouched ? 1 : 0;
      return !untouched && this.audible(id) ? this.volume(id) ** 2 : 0;
    });
  }

  private open(owner: Section | null) {
    const opened = this.decks.get(owner);
    if (opened) return opened;
    const file = async (id: string, name: string, offset: number): Promise<DeckFile> => ({
      id,
      src: await this.address(name),
      offset,
    });
    const deck = Promise.all([
      file(fullMix, fullMix, 0),
      ...(owner ?? this.song).parts.map(({ id }) =>
        file(id, partFile(id, owner), owner?.start ?? 0),
      ),
    ]).then(
      (files) =>
        new Deck(
          files,
          () => this.tick(),
          () => this.ended(),
        ),
    );
    deck.catch(() => this.decks.delete(owner));
    this.decks.set(owner, deck);
    return deck;
  }

  private async start(request: number, time: number) {
    const owner = sectionAt(this.song, time) ?? null;
    const deck = await this.open(owner);
    if (request !== this.request) return;
    if (this.deck?.deck !== deck) this.deck?.deck.pause();
    this.deck = { owner, deck };
    this.from = time;
    deck.speed(this.speed);
    await deck.cue(time);
    if (request !== this.request) return;
    this.balance();
    await deck.play();
    if (request !== this.request) {
      if (!this.playing) deck.pause();
      return;
    }
    this.moving = true;
    this.follow();
  }

  private ended() {
    if (this.looping) return void this.play();
    this.halt();
    this.time = this.song.duration;
  }

  private follow() {
    cancelAnimationFrame(this.frame);
    const step = () => {
      this.tick();
      if (this.moving) this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  private tick() {
    if (!this.moving || !this.deck) return;
    const { owner, deck } = this.deck;
    const now = deck.time;
    const [from, to] = this.loop;
    if (this.looping && now >= to) this.time = from;
    else {
      const ahead = sectionAt(this.song, now + warmUp) ?? null;
      if (!this.looping && !this.decks.has(ahead)) void this.open(ahead).catch(() => null);
      if ((sectionAt(this.song, now) ?? null) === owner) {
        this.time = Math.max(this.from, now - behind() * this.speed);
        return;
      }
      this.time = now;
    }
    void this.play();
  }
}
