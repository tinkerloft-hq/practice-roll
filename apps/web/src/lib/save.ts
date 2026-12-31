import { downloadZip } from "client-zip";
import { partLabel } from "./labels";
import { partFile, type Player } from "./player.svelte";
import { clock } from "./song";

const plain = (name: string) => name.replaceAll(/[\\/:*?"<>|]/g, " ").trim();

/** "Alehu", or "Alehu 1.20" for a close split, so files from different splits don't share a name. */
const baseName = ({ song, section }: Player) =>
  plain(section ? `${song.title} ${clock(section.start).replace(":", ".")}` : song.title);

const partName = (player: Player, id: string) =>
  `${baseName(player)} - ${plain(partLabel(id))}.m4a`;

const keep = (url: string, name: string) => {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

export const savePart = async (player: Player, id: string) => {
  const name = partName(player, id);
  keep(await player.address(partFile(id, player.section)), name);
};

export const saveParts = async (player: Player) => {
  const { section } = player;
  const name = `${baseName(player)}.zip`;
  const files = await Promise.all(
    player.parts.map(async ({ id }) => {
      const entry = partName(player, id);
      const url = await player.address(partFile(id, section));
      const input = await fetch(url).then((response) => response.blob());
      URL.revokeObjectURL(url);
      return { name: entry, input };
    }),
  );
  keep(URL.createObjectURL(await downloadZip(files).blob()), name);
};
