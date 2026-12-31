import { describe, expect, it } from "vitest";
import demo from "./assets/demo/song.json";
import {
  clock,
  fromHome,
  homeOf,
  leadOf,
  nextSplit,
  type Note,
  type Part,
  partsAt,
  type Scale,
  type Song,
  spell,
  titleFrom,
  trackOf,
} from "./song";

const scale: Scale = {
  notes: [1, 4, 6, 8, 11],
  home: 6,
  home_runner_up: 4,
  home_agree: [],
  home_cues: 5,
  home_sure: true,
  kinits: [],
};

describe("spelling", () => {
  it("uses sharps for a scale with E or B and no F", () => {
    expect(scale.notes.map((n) => spell(n, scale.notes))).toEqual(["C♯", "E", "F♯", "G♯", "B"]);
  });
  it("uses flats when F is in the scale", () => {
    expect([0, 2, 5, 7, 10].map((n) => spell(n, [0, 2, 5, 7, 10]))).toEqual([
      "C",
      "D",
      "F",
      "G",
      "B♭",
    ]);
  });
});

describe("home note", () => {
  it("prefers what the player chose, including C", () => {
    expect(homeOf(0, scale)).toBe(0);
    expect(homeOf(null, scale)).toBe(6);
  });
  it("starts the scale on it", () => {
    expect(fromHome(scale.notes, 6)).toEqual([6, 8, 11, 1, 4]);
  });
});

describe("text and time", () => {
  it("drops track numbers and the extension from a file name", () => {
    expect(titleFrom("03 - Lemelkam Honelign.mp3")).toBe("Lemelkam Honelign");
    expect(titleFrom(".mp3")).toBe("Untitled");
  });
  it("formats seconds", () => {
    expect(clock(65.9)).toBe("1:05");
  });
});

const part = (id: string, level: number, ...line: Note[]): Part => ({
  id,
  level,
  notes: { line, all: line },
});

describe("close splits", () => {
  const song: Song = {
    id: "a",
    title: "A",
    added: 0,
    home: null,
    duration: 60,
    scale: null,
    parts: [part("vocals", -6), part("bass", -9, [5, 6, 40], [12, 13, 41], [31, 32, 42])],
    sections: [
      {
        start: 10,
        seconds: 20,
        parts: [part("wind", -12), part("plucked", -8), part("bass", -9, [1, 2, 43])],
      },
      { start: 20, seconds: 20, parts: [part("bass", -9, [5, 6, 44], [15, 16, 45])] },
    ],
  };

  it("replace the quick notes where there is one, without doubling an overlap", () => {
    expect(trackOf(song, "bass")).toEqual([
      [5, 6, 40],
      [11, 12, 43],
      [35, 36, 45],
    ]);
  });
  it("show every note of a chord, but one line for singing and bass", () => {
    const chord: Note[] = [
      [0, 1, 60, 0.8, 0],
      [0, 1, 64, 0.8, 0],
    ];
    const notes = { line: chord.slice(0, 1), all: chord };
    const parts = ["guitar", "vocals", "bass"].map((id) => ({ id, level: -6, notes }));
    const both = { ...song, parts, sections: [] };
    expect(["guitar", "vocals", "bass"].map((id) => trackOf(both, id).length)).toEqual([2, 1, 1]);
  });
  it("bring their own parts", () => {
    expect(partsAt(song, 9).map((p) => p.id)).toEqual(["vocals", "bass"]);
    expect(partsAt(song, 10).map((p) => p.id)).toEqual(["wind", "plucked", "bass"]);
  });
  it("lead with the louder of horns and plucked strings", () => {
    expect(leadOf(partsAt(song, 10))).toBe("plucked");
    expect(leadOf(song.parts)).toBe("vocals");
    expect(leadOf([])).toBeUndefined();
  });
  it("continue after what is split, without running past the song", () => {
    expect(nextSplit(song, 3, 10)).toBe(0);
    expect(nextSplit(song, 12, 10)).toBe(40);
    expect(nextSplit(song, 57, 10)).toBe(50);
    expect(nextSplit({ ...song, duration: 40 }, 12, 10)).toBeNull();
  });
  it("show notes for every pitched part of the demo song", () => {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- written by the engine, like any split
    const parts = demo.parts as unknown as ReadonlyArray<Part>;
    const pitched = parts.flatMap(({ id, notes }) => (notes ? [id] : []));
    const shown = { ...song, parts, sections: [] };
    expect(pitched).toEqual(["wind", "piano", "bass"]);
    expect(pitched.filter((id) => trackOf(shown, id).length === 0)).toEqual([]);
  });
});
