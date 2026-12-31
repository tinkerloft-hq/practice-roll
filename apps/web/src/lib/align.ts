/**
 * How many samples early `copy` is against `original`. An encoder trims a little off the start, and how
 * much depends on the browser, so a part that is encoded twice would run ahead of the others.
 */
export const lead = (original: Float32Array, copy: Float32Array, reach = 4096) => {
  const span = 8192;
  let from = reach;
  let loudest = 0;
  for (let at = reach; at + span + reach < original.length; at += span) {
    let energy = 0;
    for (let i = at; i < at + span; i++) energy += (original[i] ?? 0) ** 2;
    if (energy > loudest) [loudest, from] = [energy, at];
  }
  let [best, most] = [0, 0];
  for (let shift = -reach; shift <= reach; shift++) {
    let match = 0;
    for (let i = from; i < from + span; i++) match += (original[i] ?? 0) * (copy[i - shift] ?? 0);
    if (match > most) [most, best] = [match, shift];
  }
  return best;
};
