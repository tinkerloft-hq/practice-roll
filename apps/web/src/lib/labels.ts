import type { Trouble } from "./library.svelte";
import { m } from "#lib/paraglide/messages.js";

const parts: Readonly<Record<string, () => string>> = {
  vocals: m.part_vocals,
  bass: m.part_bass,
  other: m.part_other,
  guitar: m.part_guitar,
  piano: m.part_piano,
  drums: m.part_drums,
  wind: m.part_wind,
  plucked: m.part_plucked,
  strings: m.part_strings,
  keys: m.part_keys,
  e_guitar: m.part_e_guitar,
};

export const partLabel = (id: string) => parts[id]?.() ?? id;

const colors: Readonly<Record<string, string>> = {
  wind: "wind",
  plucked: "plucked",
  bass: "bass",
  vocals: "vocals",
  piano: "b",
  strings: "b",
  guitar: "c",
  e_guitar: "c",
};

/** The CSS variable a part is drawn in, from packages/tokens. */
export const partColor = (channel: string) =>
  channel === "mix" ? "--primary" : `--part-${colors[channel.split("/").pop() ?? ""] ?? "a"}`;

const troubles: Readonly<Record<Trouble, () => string>> = {
  engine: m.error_engine,
  audio: m.error_audio,
  too_long: m.error_too_long,
  quota: m.error_quota,
  split: m.error_split,
  storage: m.error_storage,
  play: m.error_play,
};

export const troubleText = (trouble: Trouble) => troubles[trouble]();
