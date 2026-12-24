import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { parseArgs } from "node:util";

const { values } = parseArgs({
  options: {
    slug: { type: "string" },
    name: { type: "string" },
    "bundle-id": { type: "string" },
    scope: { type: "string" },
  },
});

const slug = values.slug;
const name = values.name;
const bundleId = values["bundle-id"];
if (!slug || !name || !bundleId || !/^[a-z][a-z0-9-]*$/.test(slug)) {
  console.error(
    'Usage: node scripts/rename.mjs --slug acme --name "Acme" --bundle-id com.acme.app [--scope @acme]',
  );
  process.exit(1);
}
const scope = values.scope ?? `@${slug}`;

const root = new URL("..", import.meta.url).pathname;
const skipDirs = new Set([
  "node_modules",
  ".git",
  ".svelte-kit",
  ".turbo",
  ".expo",
  "dist",
  "paraglide",
  "docs",
]);
const skipFiles = new Set(["README.md", "AGENTS.md", "scripts/rename.mjs"]);
const textFile = /\.(ts|tsx|js|mjs|json|jsonc|svelte|css|ya?ml|sql|example)$/;

const rules = [
  [/com\.example\.starter/g, bundleId],
  [/@starter\//g, `${scope}/`],
  [/\bStarter\b/g, name],
  [/\bstarter\b/g, slug],
];

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!skipDirs.has(entry.name)) yield* walk(join(dir, entry.name));
    } else if (
      entry.name === ".env.example" ||
      entry.name === "bun.lock" ||
      textFile.test(entry.name)
    ) {
      yield join(dir, entry.name);
    }
  }
}

let changed = 0;
for await (const file of walk(root)) {
  const path = relative(root, file);
  if (skipFiles.has(path)) continue;
  const before = await readFile(file, "utf8");
  const after =
    path === "bun.lock"
      ? before.replace(rules[1][0], rules[1][1])
      : rules.reduce((text, [pattern, value]) => text.replace(pattern, value), before);
  if (after !== before) {
    await writeFile(file, after);
    changed++;
    console.log(`updated ${path}`);
  }
}

console.log(`\n${changed} files updated. Next: bun install && bun check`);
