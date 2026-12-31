import { error } from "@sveltejs/kit";
import { tasks } from "#lib/tasks.js";
import type { EntryGenerator, PageLoad } from "./$types";

export const entries: EntryGenerator = () => tasks.map(({ path }) => ({ task: path }));

export const load: PageLoad = ({ params }) => {
  const task = tasks.find(({ path }) => path === params.task);
  if (!task) error(404);
  return { task };
};
