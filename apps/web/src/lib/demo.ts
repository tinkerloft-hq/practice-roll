import split from "./assets/demo/song.json";
import type { FileAddress } from "./player.svelte";
import type { Song, SongSplit } from "./song";

const files = import.meta.glob<string>("./assets/demo/*.m4a", {
  eager: true,
  query: "?url",
  import: "default",
});

/** Half a minute of a freely licensed tune, already split, so visitors can try the player at once. */
export const demoSong: Song = {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- written by the engine, like any split
  ...(split as unknown as SongSplit),
  id: "demo",
  title: "Long Stroll",
  added: 0,
  home: null,
  sections: [],
};

export const demoAddress: FileAddress = async (name) => {
  const url = files[`./assets/demo/${name.replace("song/", "")}.m4a`];
  if (!url) throw new Error(`no demo file ${name}`);
  return url;
};
