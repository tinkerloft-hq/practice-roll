import { describe, expect, it } from "vitest";
import { clock, fromHome, homeOf, shift, spell, titleFrom, type Scale } from "./song";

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
  it("formats and shifts seconds", () => {
    expect(clock(65.9)).toBe("1:05");
    expect(shift({ line: [[0, 1, 60]], all: [] }, 70).line).toEqual([[70, 71, 60]]);
  });
});
