import { panelAlt } from "./render.ts";
import type { Stats } from "./stats.ts";

const START = "<!-- stats:start -->";
const END = "<!-- stats:end -->";

/** The README block between the stats markers. */
export function statsBlock(stats: Stats): string {
  return `<p><picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/panel-dark.svg">
  <img src="assets/panel-light.svg" alt="${panelAlt(stats)}" width="100%">
</picture></p>

<sub>Updated daily, dependents weekly. Stars and dependents cover my own repositories and the organizations I maintain. The dependents count is an estimate based on GitHub's dependency graph.</sub>`;
}

/** Replaces everything between the stats markers, leaving the rest of the README untouched. */
export function replaceStatsBlock(readme: string, stats: Stats): string {
  const start = readme.indexOf(START);
  const end = readme.indexOf(END, start);
  if (start === -1 || end === -1) throw new Error(`README needs a ${START} … ${END} block`);
  return `${readme.slice(0, start + START.length)}\n${statsBlock(stats)}\n${readme.slice(end)}`;
}
