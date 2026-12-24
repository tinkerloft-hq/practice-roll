type Note = readonly [start: number, end: number, midi: number, strength?: number, faint?: number];
export type NoteMode = "line" | "all";

export interface PartNotes {
  readonly line: ReadonlyArray<Note>;
  readonly all: ReadonlyArray<Note>;
}

export interface Part {
  readonly id: string;
  readonly level: number;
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

/** Section notes are counted from the start of the section; the roll wants song time. */
export const shift = (notes: PartNotes, by: number): PartNotes => {
  const move = (list: ReadonlyArray<Note>) =>
    list.map(([start, end, ...rest]): Note => [start + by, end + by, ...rest]);
  return { line: move(notes.line), all: move(notes.all) };
};
