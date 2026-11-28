import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { contributionsPerYear, publicRepos } from "./account.ts";
import { LOGIN, OWNERS, paths } from "./config.ts";
import { estimateDependents, scrapeDependents, type RepoDependents } from "./dependents.ts";
import { GitHub } from "./github.ts";
import { replaceStatsBlock } from "./readme.ts";
import { renderPanel, themes } from "./render.ts";
import { loadStats, saveStats, totalContributions, type Stats } from "./stats.ts";

const USAGE = `Usage: node src/main.ts [--dependents] [--render-only]

Refreshes data/stats.json from GitHub, then renders the stats panel and the README block from it.

  --dependents   also re-scrape the dependents of every repository (slow, several minutes)
  --render-only  skip GitHub and render from the existing data/stats.json

Needs GITHUB_TOKEN unless --render-only is set.`;

/** A dependents estimate below this share of the previous one is treated as a scrape gone wrong. */
const MIN_DEPENDENTS_RATIO = 0.5;

/** Repositories whose dependents page may fail to parse before the whole scrape counts as failed. */
const MAX_DEPENDENTS_FAILURE_RATIO = 0.1;

/**
 * A contribution total below this share of the previous one is treated as private contributions
 * going missing (the profile setting turned off, or an API change), not as real history. Past
 * years never shrink by themselves.
 */
const MIN_CONTRIBUTIONS_RATIO = 0.9;

const warn = (message: string) => console.warn(process.env.GITHUB_ACTIONS ? `::warning::${message}` : `warning: ${message}`);

async function refresh(previous: Stats, withDependents: boolean): Promise<Stats> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is not set");
  const gh = new GitHub(token);

  const [perYear, repos] = await Promise.all([contributionsPerYear(gh, LOGIN), publicRepos(gh, OWNERS)]);
  const sources = repos.filter((repo) => !repo.fork);
  const stats: Stats = {
    contributionsPerYear: perYear,
    stars: sources.reduce((sum, repo) => sum + repo.stargazers_count, 0),
    repos: sources.length,
    dependents: previous.dependents,
  };
  if (totalContributions(stats) < totalContributions(previous) * MIN_CONTRIBUTIONS_RATIO) {
    warn(
      `keeping the previous contributions: the total fell from ${totalContributions(previous)} to ${totalContributions(stats)}, ` +
        "check that the profile still shows private contributions",
    );
    stats.contributionsPerYear = previous.contributionsPerYear;
  }
  console.log(`refreshed: ${totalContributions(stats)} contributions, ${stats.stars} stars, ${stats.repos} repos`);

  if (withDependents) {
    try {
      // An empty repository has no dependency graph page to read.
      const scraped = sources.filter((repo) => repo.size > 0).map((repo) => repo.full_name);
      stats.dependents = await refreshDependents(scraped, new Set(repos.map((repo) => repo.full_name.toLowerCase())));
      if (stats.dependents.estimate < previous.dependents.estimate * MIN_DEPENDENTS_RATIO) {
        throw new Error(`estimate fell from ${previous.dependents.estimate} to ${stats.dependents.estimate}`);
      }
    } catch (error) {
      warn(`keeping the previous dependents count: ${(error as Error).message}`);
      stats.dependents = previous.dependents;
    }
  }
  return stats;
}

async function refreshDependents(repos: string[], own: Set<string>): Promise<Stats["dependents"]> {
  const results: RepoDependents[] = [];
  const failed: string[] = [];
  // One repository at a time: github.com rate limits page views far harder than the API.
  for (const repo of repos) {
    try {
      const result = await scrapeDependents(repo);
      if (result.total > 0) console.log(`${repo}: ${result.total} dependents, ${result.listed.length} listed`);
      results.push(result);
    } catch (error) {
      warn(`skipping the dependents of ${repo}: ${(error as Error).message}`);
      failed.push(repo);
    }
  }
  if (failed.length > repos.length * MAX_DEPENDENTS_FAILURE_RATIO) {
    throw new Error(`${failed.length} of ${repos.length} dependents pages failed`);
  }
  const dependents = estimateDependents(results, own);
  console.log(`dependents: ${dependents.estimate} estimated, ${dependents.unique} unique listed`);
  return dependents;
}

async function render(stats: Stats): Promise<void> {
  await Promise.all(themes.map((theme) => writeFile(paths.panel(theme), renderPanel(stats, theme))));
  const readme = await readFile(paths.readme, "utf8");
  await writeFile(paths.readme, replaceStatsBlock(readme, stats));
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      dependents: { type: "boolean", default: false },
      "render-only": { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  if (values.help) return console.log(USAGE);

  let stats = await loadStats(paths.stats);
  if (!values["render-only"]) {
    stats = await refresh(stats, values.dependents);
    await saveStats(paths.stats, stats);
  }
  await render(stats);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
