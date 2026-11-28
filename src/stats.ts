import { readFile, writeFile } from "node:fs/promises";

/** The snapshot in data/stats.json that the panel and README are rendered from. */
export interface Stats {
  /** Contribution totals per calendar year, keyed by year. The current year is partial. */
  contributionsPerYear: Record<string, number>;
  /** Stars on the owners' public repositories that are not forks. */
  stars: number;
  /** The owners' public repositories that are not forks, shown as open source repos. */
  repos: number;
  /** Repositories outside the owners that depend on at least one of their repositories. */
  dependents: {
    /** The estimate shown on the profile, see estimateDependents. */
    estimate: number;
    /** Listed dependents after deduplication, the exact lower bound. */
    unique: number;
  };
}

export const totalContributions = (stats: Stats) => Object.values(stats.contributionsPerYear).reduce((a, b) => a + b, 0);

export async function loadStats(url: URL): Promise<Stats> {
  return JSON.parse(await readFile(url, "utf8")) as Stats;
}

export async function saveStats(url: URL, stats: Stats): Promise<void> {
  await writeFile(url, `${JSON.stringify(stats, null, 2)}\n`);
}
