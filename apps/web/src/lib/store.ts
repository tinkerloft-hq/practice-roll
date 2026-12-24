import type { Song } from "./song";

const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("practice-roll", 1);
    request.addEventListener("upgradeneeded", () => {
      request.result.createObjectStore("songs", { keyPath: "id" });
      request.result.createObjectStore("audio");
    });
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error ?? new Error("indexedDB")));
  });

let database: Promise<IDBDatabase> | undefined;

const run = async <A>(
  mode: IDBTransactionMode,
  work: (songs: IDBObjectStore, audio: IDBObjectStore) => IDBRequest<A> | undefined,
) => {
  const db = await (database ??= open());
  return new Promise<A | undefined>((resolve, reject) => {
    const transaction = db.transaction(["songs", "audio"], mode);
    const request = work(transaction.objectStore("songs"), transaction.objectStore("audio"));
    transaction.addEventListener("complete", () => resolve(request?.result));
    transaction.addEventListener("abort", () =>
      reject(transaction.error ?? new Error("indexedDB")),
    );
  });
};

const fileKey = (song: string, name: string) => `${song}/${name}`;

export const listSongs = async () => {
  const songs = (await run<Song[]>("readonly", (store) => store.getAll())) ?? [];
  return songs.toSorted((a, b) => b.added - a.added);
};

/** Saves the song and its new audio together, so a full disk never leaves one without the other. */
export const saveSong = (song: Song, files: ReadonlyMap<string, Blob> = new Map()) =>
  run("readwrite", (songs, audio) => {
    songs.put(song);
    for (const [name, blob] of files) audio.put(blob, fileKey(song.id, name));
    return undefined;
  });

export const readFile = (song: string, name: string) =>
  run<Blob | undefined>("readonly", (_, audio) => audio.get(fileKey(song, name)));

export const removeSong = (song: string) =>
  run("readwrite", (songs, audio) => {
    songs.delete(song);
    audio.delete(IDBKeyRange.bound(`${song}/`, `${song}/\uffff`));
    return undefined;
  });
