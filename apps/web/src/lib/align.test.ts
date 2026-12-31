import { expect, it } from "vitest";
import { lead } from "./align";

let seed = 1;
const noise = Float32Array.from({ length: 60000 }, () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647 - 0.5;
});

it("finds how far a copy runs ahead or behind", () => {
  expect(lead(noise, noise)).toBe(0);
  expect(lead(noise, noise.slice(255))).toBe(255);
  const late = new Float32Array(noise.length);
  late.set(noise.subarray(0, -1024), 1024);
  expect(lead(noise, late)).toBe(-1024);
});

it("leaves silence alone", () => {
  expect(lead(new Float32Array(60000), new Float32Array(60000))).toBe(0);
});
