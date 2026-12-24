import { readFileSync, writeFileSync } from "node:fs";

const { radius, light, dark } = JSON.parse(
  readFileSync(new URL("./tokens.json", import.meta.url), "utf8"),
);
const header = "/* Generated from tokens.json by build.mjs. Do not edit. */\n";
const vars = (entries, indent, prefix = "") =>
  Object.entries(entries)
    .map(([name, value]) => `${indent}--${prefix}${name}: ${value};`)
    .join("\n");
const colorAliases = Object.keys(light)
  .map((name) => `\t--color-${name}: var(--${name});`)
  .join("\n");
const radii = `\t--radius-sm: calc(var(--radius) * 0.6);
\t--radius-md: calc(var(--radius) * 0.8);
\t--radius-lg: var(--radius);
\t--radius-xl: calc(var(--radius) * 1.4);
\t--radius-2xl: calc(var(--radius) * 1.8);
\t--radius-3xl: calc(var(--radius) * 2.2);
\t--radius-4xl: calc(var(--radius) * 2.6);`;

const web = `${header}
:root {
\t--radius: ${radius};
${vars(light, "\t")}
}

.dark {
${vars(dark, "\t")}
}

@theme inline {
${colorAliases}
${radii}
}
`;

// Uniwind switches themes with @variant blocks instead of a .dark class.
const native = `${header}
@layer theme {
\t:root {
\t\t--radius: ${radius};

\t\t@variant light {
${vars(light, "\t\t\t", "color-")}
\t\t}

\t\t@variant dark {
${vars(dark, "\t\t\t", "color-")}
\t\t}
\t}
}

@theme {
${radii}
}
`;

writeFileSync(new URL("./web.css", import.meta.url), web);
writeFileSync(new URL("./native.css", import.meta.url), native);
