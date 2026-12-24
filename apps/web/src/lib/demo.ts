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

const loaded = new Map<string, Promise<Blob>>();

const load = (url: string) => {
  let blob = loaded.get(url);
  if (!blob) {
    blob = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`demo file: ${response.status}`);
      return response.blob();
    });
    blob.catch(() => loaded.delete(url));
    loaded.set(url, blob);
  }
  return blob;
};

/** Whole files, not streams: parts that buffer separately on a slow connection keep stopping each other. */
export const demoAddress: FileAddress = async (name) => {
  const url = files[`./assets/demo/${name.replace("song/", "")}.m4a`];
  if (!url) throw new Error(`no demo file ${name}`);
  return URL.createObjectURL(await load(url));
};

/** About 1.4 MB, fetched ahead so that pressing Listen makes a sound at once. */
export const warmDemo = () => {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- not in the DOM types yet
  const { connection } = navigator as { connection?: { saveData?: boolean } };
  if (connection?.saveData) return;
  for (const url of Object.values(files)) load(url).catch(() => null);
};
