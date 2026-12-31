import { describe, expect, it } from "vitest";
import { Loudness } from "./loudness";
import { type Song, transpose } from "./song";

const steady = (length: number, value: number) =>
  [new Float32Array(length).fill(value), new Float32Array(length).fill(value)] as const;

describe("loudness", () => {
  it("is the same whether a part arrives whole or in pieces", () => {
    const whole = new Loudness(1000, 10);
    whole.add(steady(1000, 0.5), 0);
    const pieces = new Loudness(1000, 10);
    pieces.add(steady(330, 0.5), 0);
    pieces.add(steady(670, 0.5), 330);
    expect(pieces.shape).toEqual(whole.shape);
    expect(pieces.level(whole)).toBeCloseTo(0);
  });
  it("compares a part with its song in decibels", () => {
    const song = new Loudness(1000, 10);
    song.add(steady(1000, 1), 0);
    const part = new Loudness(1000, 10);
    part.add(steady(1000, 0.1), 0);
    expect(part.level(song)).toBeCloseTo(-20, 1);
  });
  it("draws the loudest moment at full height", () => {
    const part = new Loudness(100, 2);
    part.add(steady(50, 0.2), 0);
    part.add(steady(50, 0.4), 50);
    expect(part.shape).toEqual([0.5, 1]);
  });
});

describe("another key", () => {
  const song: Song = {
    id: "a",
    title: "A",
    added: 0,
    duration: 10,
    home: 11,
    scale: {
      notes: [0, 2, 4, 7, 11],
      home: 0,
      home_runner_up: 7,
      home_agree: [],
      home_cues: 1,
      home_sure: true,
      kinits: [{ home: 11, name: "x" }],
    },
    parts: [{ id: "bass", level: 0, notes: { line: [[0, 1, 40, 0.5]], all: [] } }],
    sections: [],
  };
  it("moves the notes, the scale and the home note together", () => {
    const up = transpose(song, 2);
    expect(up.parts[0]?.notes?.line).toEqual([[0, 1, 42, 0.5]]);
    expect(up.scale?.notes).toEqual([1, 2, 4, 6, 9]);
    expect([up.home, up.scale?.home, up.scale?.kinits[0]?.home]).toEqual([1, 2, 1]);
  });
  it("wraps downwards too, and comes back to where it was", () => {
    expect(transpose(transpose(song, -5), 5)).toEqual(song);
  });
});
