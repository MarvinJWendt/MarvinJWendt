import type { GitHub } from "./github.ts";

export interface Repo {
  full_name: string;
  private: boolean;
  fork: boolean;
  stargazers_count: number;
  /** Size in KB. Zero means the repository is empty. */
  size: number;
}

/**
 * Returns the user's contribution total for every calendar year since the account was created.
 * Private contributions are included when the token belongs to the user or the profile shows them.
 * Years are split at midnight UTC, so a contribution made around New Year in another timezone can
 * land in a different year than on the profile's contribution graph.
 */
export async function contributionsPerYear(gh: GitHub, login: string, now = new Date()): Promise<Record<string, number>> {
  const { user } = await gh.graphql<{ user: { createdAt: string } }>(
    "query($login: String!) { user(login: $login) { createdAt } }",
    { login },
  );
  const first = new Date(user.createdAt).getUTCFullYear();
  const last = now.getUTCFullYear();

  // contributionsCollection spans at most one year, so ask for each year on its own.
  const years = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const totals = await Promise.all(
    years.map(async (year) => {
      const to = year === last ? now.toISOString() : `${year}-12-31T23:59:59Z`;
      const data = await gh.graphql<{ user: { contributionsCollection: { contributionCalendar: { totalContributions: number } } } }>(
        `query($login: String!, $from: DateTime!, $to: DateTime!) {
          user(login: $login) { contributionsCollection(from: $from, to: $to) { contributionCalendar { totalContributions } } }
        }`,
        { login, from: `${year}-01-01T00:00:00Z`, to },
      );
      return [String(year), data.user.contributionsCollection.contributionCalendar.totalContributions] as const;
    }),
  );
  return Object.fromEntries(totals);
}

/** Lists the public repositories of every owner, forks included. */
export async function publicRepos(gh: GitHub, owners: readonly string[]): Promise<Repo[]> {
  const lists = await Promise.all(owners.map((owner) => gh.paginate<Repo>(`/users/${owner}/repos?type=owner&per_page=100`)));
  return lists.flat().filter((repo) => !repo.private);
}
