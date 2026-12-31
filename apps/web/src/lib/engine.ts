import { Client, handle_file } from "@gradio/client";
import { PUBLIC_ENGINE_URL } from "$app/env/public";
import type { Section, SongSplit } from "./song";

export type Progress =
  | { readonly step: "sending" }
  | { readonly step: "queued"; readonly ahead: number }
  | { readonly step: "working" }
  /** Fetching the splitter to this computer, from 0 to 1. */
  | { readonly step: "model"; readonly done: number }
  /** Splitting on this computer: how far, from 0 to 1, and the seconds left once that is known. */
  | { readonly step: "splitting"; readonly done: number; readonly left: number | null };

const reasons = ["engine", "audio", "too_long", "quota", "split", "device"] as const;
export type Reason = (typeof reasons)[number];

export class EngineError extends Error {
  readonly reason: Reason;
  constructor(reason: Reason, cause?: unknown) {
    super(reason, { cause });
    this.reason = reason;
  }
}

const reasonFor = (message: string): Reason => {
  if (/quota|gpu limit|runs limit/i.test(message)) return "quota";
  if (message.includes("unreadable") || message.includes("too_short")) return "audio";
  if (message.includes("too_long")) return "too_long";
  return "split";
};

export interface About {
  /** Seconds of music in one close split, and roughly how many seconds it takes. */
  readonly section: number;
  readonly section_wait: number;
}

interface WithFiles {
  readonly files: Readonly<Record<string, { readonly url: string }>>;
}

let client: Promise<Client> | undefined;

const connect = () => {
  client ??= Client.connect(PUBLIC_ENGINE_URL, { events: ["data", "status"] }).catch(
    (cause: unknown) => {
      client = undefined;
      throw new EngineError("engine", cause);
    },
  );
  return client;
};

const finished = async (
  job: ReturnType<Client["submit"]>,
  onProgress: (progress: Progress) => void,
) => {
  for await (const event of job) {
    if (event.type === "data") return event.data[0];
    if (event.type !== "status") continue;
    if (event.stage === "error")
      throw new EngineError(reasonFor(JSON.stringify(event.message ?? "")));
    const ahead = event.position ?? 0;
    onProgress(
      event.stage === "pending" && ahead > 0 ? { step: "queued", ahead } : { step: "working" },
    );
  }
  throw new EngineError("split");
};

/** A split has already cost its GPU time by now, so one dropped connection should not lose it. */
const fetchAgain = async (url: string, tries = 3): Promise<Response> => {
  try {
    return await fetch(url);
  } catch (cause) {
    if (tries <= 1) throw new EngineError("engine", cause);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return fetchAgain(url, tries - 1);
  }
};

const download = async (files: WithFiles["files"]) => {
  const blobs = await Promise.all(
    Object.entries(files).map(async ([name, { url }]) => {
      const response = await fetchAgain(url);
      if (!response.ok) throw new EngineError("split", response.status);
      return [name, await response.blob()] as const;
    }),
  );
  return new Map(blobs);
};

const call = async <A>(
  endpoint: string,
  payload: Record<string, unknown>,
  onProgress: (progress: Progress) => void,
) => {
  onProgress({ step: "sending" });
  const app = await connect();
  const result = await finished(app.submit(endpoint, payload), onProgress);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the engine is ours; practice_roll/jobs.py returns these shapes
  const { files, ...split } = result as A & WithFiles;
  return { split, files: await download(files) };
};

export const about = async () => {
  const app = await connect();
  const { data } = await app.predict<[About]>("/about", {});
  return data[0];
};

export const splitSong = (file: Blob, onProgress: (progress: Progress) => void) =>
  call<SongSplit>("/song", { file: handle_file(file) }, onProgress);

export const splitSection = (file: Blob, start: number, onProgress: (progress: Progress) => void) =>
  call<Section>("/section", { file: handle_file(file), start }, onProgress);
