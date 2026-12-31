import { m } from "#lib/paraglide/messages.js";

/** Pages for people who came to do one thing. Each is the front page with its own words. */
export interface Task {
  readonly path: string;
  readonly part: string;
  readonly link: () => string;
  readonly page: () => string;
  readonly title: () => string;
  readonly text: () => string;
  readonly expect: () => string;
}

export const tasks: ReadonlyArray<Task> = [
  {
    path: "remove-vocals",
    part: "vocals",
    link: m.task_vocals_link,
    page: m.task_vocals_page,
    title: m.task_vocals_title,
    text: m.task_vocals_text,
    expect: m.task_vocals_expect,
  },
  {
    path: "remove-guitar",
    part: "guitar",
    link: m.task_guitar_link,
    page: m.task_guitar_page,
    title: m.task_guitar_title,
    text: m.task_guitar_text,
    expect: m.task_guitar_expect,
  },
  {
    path: "remove-bass",
    part: "bass",
    link: m.task_bass_link,
    page: m.task_bass_page,
    title: m.task_bass_title,
    text: m.task_bass_text,
    expect: m.task_bass_expect,
  },
  {
    path: "remove-drums",
    part: "drums",
    link: m.task_drums_link,
    page: m.task_drums_page,
    title: m.task_drums_title,
    text: m.task_drums_text,
    expect: m.task_drums_expect,
  },
  {
    path: "remove-piano",
    part: "piano",
    link: m.task_piano_link,
    page: m.task_piano_page,
    title: m.task_piano_title,
    text: m.task_piano_text,
    expect: m.task_piano_expect,
  },
];
