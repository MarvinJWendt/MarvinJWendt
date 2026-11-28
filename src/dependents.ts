import { fetchText, sleep } from "./http.ts";

/**
 * GitHub has no API for a repository's dependents, so these helpers read the
 * "Dependency graph > Dependents" page (github.com/{repo}/network/dependents).
 *
 * The page shows a headline total and lists 30 dependents per page. The headline counts more
 * repositories than the list ever shows (private and deleted ones are counted, not listed),
 * which is why the profile number is an estimate. See estimateDependents.
 *
 * A repository that publishes several packages has a package selector on that page, and only the
 * default package is read. That fits the Go repositories here, which each publish one module.
 */

export interface DependentsPage {
  /** The headline "N Repositories" total of the selected package. */
  total: number;
  /** Repositories listed on this page, as "owner/name". */
  repos: string[];
  /** The URL of the next page, if there is one. */
  next?: string;
}

export interface RepoDependents {
  repo: string;
  total: number;
  listed: string[];
}

export function parseDependentsPage(html: string): DependentsPage {
  const text = html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
  const headline = /([\d,]+) Repositories/.exec(text)?.[1];
  if (headline === undefined) throw new Error("dependents page has no repository total, its layout may have changed");

  const repos = [...html.matchAll(/class="text-bold" data-hovercard-type="repository"[^>]*href="\/([^"/]+\/[^"/]+)"/g)].map((m) => m[1]!);
  const next = /href="(https:\/\/github\.com\/[^"]+dependents_after=[^"]+)"/.exec(html)?.[1]?.replaceAll("&amp;", "&");
  return { total: Number(headline.replaceAll(",", "")), repos, next };
}

const isRateLimited = (_: Response, body: string) => body.includes("Too many requests");

/** Reads every page of one repository's dependents. A repository without a dependency graph counts as zero. */
export async function scrapeDependents(repo: string, delayMs = 500): Promise<RepoDependents> {
  const listed: string[] = [];
  let total = 0;
  let url: string | undefined = `https://github.com/${repo}/network/dependents`;
  while (url) {
    const res = await fetchText(url, { init: { headers: { "user-agent": "profile-stats" } }, isRateLimited });
    if (res.status === 404) break;
    if (res.status !== 200) throw new Error(`GET ${url} failed (status ${res.status})`);
    const page = parseDependentsPage(res.body);
    total ||= page.total;
    listed.push(...page.repos);
    url = page.next;
    await sleep(delayMs);
  }
  return { repo, total, listed };
}

/**
 * Estimates how many repositories depend on at least one of the given repositories.
 *
 * Summing the headline totals double counts heavily, because a repository that uses one library
 * usually pulls in its siblings too. Deduplicating only works on the listed repositories, and
 * those undercount. So the estimate scales the largest headline total by how much the other
 * repositories add on top of it in the listed data:
 *
 *   estimate = top.total × unique / top.listed
 *
 * Dependents inside `own` (the owners' own repositories) are left out of the unique count.
 */
export function estimateDependents(results: readonly RepoDependents[], own: ReadonlySet<string>): { estimate: number; unique: number } {
  const unique = new Set(results.flatMap((r) => r.listed.map((name) => name.toLowerCase())).filter((name) => !own.has(name))).size;
  const top = results.reduce<RepoDependents | undefined>((best, r) => (r.total > (best?.total ?? 0) ? r : best), undefined);
  if (!top || top.listed.length === 0) return { estimate: unique, unique };
  return { estimate: Math.max(unique, Math.round((top.total * unique) / top.listed.length)), unique };
}
