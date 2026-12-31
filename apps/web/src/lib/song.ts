export type Note = readonly [
  start: number,
  end: number,
  midi: number,
  strength?: number,
  faint?: number,
];
interface PartNotes {
  readonly line: ReadonlyArray<Note>;
  readonly all: ReadonlyArray<Note>;
}

export interface Part {
  readonly id: string;
  readonly level: number;
  /** Loudness along the part, 0 to 1. Missing on songs split before January 2027. */
  readonly shape?: ReadonlyArray<number>;
  readonly notes: PartNotes | null;
}

export interface Scale {
  readonly notes: ReadonlyArray<number>;
  readonly home: number;
  readonly home_runner_up: number;
  readonly home_agree: ReadonlyArray<string>;
  readonly home_cues: number;
  readonly home_sure: boolean;
  readonly kinits: ReadonlyArray<{ readonly home: number; readonly name: string }>;
}

export interface SongSplit {
  readonly duration: number;
  /** Loudness along the song, 0 to 1. Missing on songs split before 25 December 2026. */
  readonly shape?: ReadonlyArray<number>;
  /** Null when nothing in the song has a pitch. */
  readonly scale: Scale | null;
  readonly parts: ReadonlyArray<Part>;
}

export interface Section {
  readonly start: number;
  readonly seconds: number;
  readonly parts: ReadonlyArray<Part>;
}

export interface Song extends SongSplit {
  readonly id: string;
  readonly title: string;
  readonly added: number;
  readonly home: number | null;
  readonly sections: ReadonlyArray<Section>;
}

const flats = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
const sharps = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];

export const homeOf = (home: number | null, scale: Scale) => home ?? scale.home;

export const spell = (pitch: number, scale: ReadonlyArray<number>) => {
  const sharp = (scale.includes(4) || scale.includes(11)) && !scale.includes(5);
  return (sharp || (pitch === 6 && scale.includes(2)) ? sharps : flats)[pitch] ?? "";
};

export const fromHome = (scale: ReadonlyArray<number>, home: number) => {
  const at = Math.max(0, scale.indexOf(home));
  return [...scale.slice(at), ...scale.slice(0, at)];
};

export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export const titleFrom = (fileName: string) =>
  fileName
    .replace(/\.[^.]+$/, "")
    .replace(/^\d+[\s._-]+/, "")
    .trim()
    .slice(0, 120) || "Untitled";

export const sectionAt = (song: Song, time: number) =>
  song.sections.find(({ start, seconds }) => time >= start && time < start + seconds);

/** Parts of a close split also hold what is left over, so either list adds up to the whole song. */
export const partsAt = (song: Song, time: number) => sectionAt(song, time)?.parts ?? song.parts;

const oneVoice = new Set(["vocals", "bass"]);

/**
 * One part's notes in song time: a single line for singing and bass, every note for parts that play chords.
 * Inside a close split its cleaner notes replace the quick ones.
 */
export const trackOf = (song: Song, id: string): ReadonlyArray<Note> => {
  const shown = oneVoice.has(id) ? "line" : "all";
  const read = (parts: ReadonlyArray<Part>) => parts.find((p) => p.id === id)?.notes?.[shown] ?? [];
  const quick = read(song.parts).filter(([start]) => !sectionAt(song, start));
  const close = song.sections.flatMap((section) =>
    read(section.parts)
      .map(([start, end, ...rest]): Note => [start + section.start, end + section.start, ...rest])
      .filter(([start]) => sectionAt(song, start) === section),
  );
  return [...quick, ...close].toSorted((a, b) => a[0] - b[0]);
};

const higher = (notes: ReadonlyArray<Note>, by: number) =>
  notes.map(([start, end, midi, ...rest]): Note => [start, end, midi + by, ...rest]);

const moved = (pitch: number, by: number) => (((pitch + by) % 12) + 12) % 12;

/** The song's notes and scale as they are when it is played this many semitones higher. */
export const transpose = (song: Song, by: number): Song => {
  if (by === 0) return song;
  const parts = (list: ReadonlyArray<Part>) =>
    list.map((part) => {
      if (!part.notes) return part;
      const { line, all } = part.notes;
      return { ...part, notes: { line: higher(line, by), all: higher(all, by) } };
    });
  const { scale, home } = song;
  return {
    ...song,
    home: home === null ? null : moved(home, by),
    scale: scale && {
      ...scale,
      notes: scale.notes.map((pitch) => moved(pitch, by)).toSorted((a, b) => a - b),
      home: moved(scale.home, by),
      home_runner_up: moved(scale.home_runner_up, by),
      kinits: scale.kinits.map((kinit) => ({ ...kinit, home: moved(kinit.home, by) })),
    },
    parts: parts(song.parts),
    sections: song.sections.map((section) => ({ ...section, parts: parts(section.parts) })),
  };
};

const leads = new Set(["wind", "plucked"]);

/** The part a player most likely came for: horns or plucked strings, whichever is louder. */
export const leadOf = (parts: ReadonlyArray<Part>) => {
  const readable = parts.filter((p) => p.notes);
  const loudest = (list: ReadonlyArray<Part>) => list.toSorted((a, b) => b.level - a.level)[0];
  return (
    loudest(readable.filter((p) => leads.has(p.id))) ??
    readable.find((p) => p.id === "vocals") ??
    readable[0]
  )?.id;
};

/** Where the next close split should start: at this moment, or after what is already split. */
export const nextSplit = (song: Song, time: number, seconds: number) => {
  let start = Math.floor(Math.min(time, song.duration));
  for (let taken = sectionAt(song, start); taken; taken = sectionAt(song, start))
    start = Math.ceil(taken.start + taken.seconds);
  if (start >= song.duration - 1) return null;
  const after = song.sections.find((s) => s.start > start)?.start ?? Math.floor(song.duration);
  const before = Math.max(
    0,
    ...song.sections.map((s) => Math.ceil(s.start + s.seconds)).filter((end) => end <= start),
  );
  return Math.max(before, Math.min(start, after - seconds));
};
