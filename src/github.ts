import { fetchText } from "./http.ts";

const API = "https://api.github.com";

/** Minimal GitHub API client: GraphQL queries and paginated REST lists. */
export class GitHub {
  readonly #headers: Record<string, string>;

  constructor(token: string) {
    this.#headers = {
      authorization: `Bearer ${token}`,
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      "user-agent": "profile-stats",
    };
  }

  async graphql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
    const { status, body } = await fetchText(`${API}/graphql`, {
      init: { method: "POST", headers: this.#headers, body: JSON.stringify({ query, variables }) },
    });
    if (status !== 200) throw new Error(`GraphQL request failed (status ${status}): ${body.slice(0, 500)}`);
    const json = JSON.parse(body) as { data?: T; errors?: { message: string }[] };
    if (json.errors?.length || !json.data) {
      throw new Error(`GraphQL request failed: ${json.errors?.map((e) => e.message).join("; ") ?? "no data"}`);
    }
    return json.data;
  }

  /** Follows the `Link: rel="next"` header until every page of a REST list is read. */
  async paginate<T>(path: string): Promise<T[]> {
    const items: T[] = [];
    let url: string | undefined = `${API}${path}`;
    while (url) {
      const { status, body, headers } = await fetchText(url, { init: { headers: this.#headers } });
      if (status !== 200) throw new Error(`GET ${url} failed (status ${status}): ${body}`);
      items.push(...(JSON.parse(body) as T[]));
      url = /<([^>]+)>;\s*rel="next"/.exec(headers.get("link") ?? "")?.[1];
    }
    return items;
  }
}
