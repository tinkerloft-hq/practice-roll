import type { Stereo } from "./audio";

/** How loud a part is, measured as its samples arrive. The same figures as the engine's `level` and `shape`. */
export class Loudness {
  private readonly bins: Float64Array;
  private readonly length: number;

  constructor(length: number, points = 400) {
    this.length = length;
    this.bins = new Float64Array(points);
  }

  add([left, right]: Stereo, start: number) {
    const { bins, length } = this;
    for (let i = 0; i < left.length; i++) {
      const bin = Math.min(bins.length - 1, Math.floor(((start + i) * bins.length) / length));
      bins[bin] = (bins[bin] ?? 0) + (left[i] ?? 0) ** 2 + (right[i] ?? 0) ** 2;
    }
  }

  get energy() {
    return this.bins.reduce((sum, bin) => sum + bin, 0);
  }

  /** Decibels compared with the whole song. */
  level(song: Loudness) {
    const level = 10 * Math.log10(this.energy / (song.energy + 1e-9) + 1e-12);
    return Number(level.toFixed(1)) + 0;
  }

  get shape() {
    const loud = [...this.bins].map(Math.sqrt);
    const most = Math.max(...loud) || 1;
    return loud.map((value) => Math.round((100 * value) / most) / 100);
  }
}
