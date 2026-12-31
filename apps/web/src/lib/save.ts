import { downloadZip } from "client-zip";
import { count } from "./count";
import { partLabel } from "./labels";
import { partFile, type Player } from "./player.svelte";
import { clock } from "./song";

const plain = (name: string) => name.replaceAll(/[\\/:*?"<>|]/g, " ").trim();

/** "Alehu", or "Alehu 1.20" for a close split, so files from different splits don't share a name. */
const baseName = ({ song, section }: Player) =>
  plain(section ? `${song.title} ${clock(section.start).replace(":", ".")}` : song.title);

export const formats = ["m4a", "wav"] as const;
export type Format = (typeof formats)[number];

const partName = (player: Player, id: string, format: Format) =>
  `${baseName(player)} - ${plain(partLabel(id))}.${format}`;

const partIn = async (player: Player, id: string, format: Format) => {
  const url = await player.address(partFile(id, player.section));
  const file = await fetch(url).then((response) => response.blob());
  URL.revokeObjectURL(url);
  if (format === "m4a") return file;
  const { decode, wav } = await import("./audio");
  return wav(await decode(file));
};

const keep = (url: string, name: string) => {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

export const savePart = async (player: Player, id: string, format: Format) => {
  count(`save-${format}`);
  const name = partName(player, id, format);
  keep(URL.createObjectURL(await partIn(player, id, format)), name);
};

export const saveParts = async (player: Player, format: Format) => {
  count(`save-all-${format}`);
  const name = `${baseName(player)}.zip`;
  const files: Array<{ name: string; input: Blob }> = [];
  // One at a time: a part of a long song is over 100 MB of samples while it is turned into WAV.
  for (const { id } of player.parts)
    // oxlint-disable-next-line no-await-in-loop -- see above
    files.push({ name: partName(player, id, format), input: await partIn(player, id, format) });
  keep(URL.createObjectURL(await downloadZip(files).blob()), name);
};
