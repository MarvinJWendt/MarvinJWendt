const RETRYABLE = new Set([429, 500, 502, 503, 504]);

/** GitHub signals secondary rate limits with a 403 that carries a retry-after or an exhausted quota. */
const isGitHubRateLimit = (res: Response) =>
  res.status === 403 && (res.headers.has("retry-after") || res.headers.get("x-ratelimit-remaining") === "0");

export interface FetchOptions {
  init?: RequestInit;
  /** Attempts before giving up, including the first one. */
  attempts?: number;
  /** Delay before the first retry; doubles on every further one. */
  backoffMs?: number;
  /** Extra check for a rate limit that comes back as a 200, such as GitHub's HTML error page. */
  isRateLimited?: (res: Response, body: string) => boolean;
}

/** Fetches a URL as text, retrying rate limits and server errors with exponential backoff or the server's retry-after. */
export async function fetchText(url: string, opts: FetchOptions = {}): Promise<{ status: number; body: string; headers: Headers }> {
  const { init, attempts = 5, backoffMs = 15_000, isRateLimited } = opts;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, init);
    const body = await res.text();
    const limited = RETRYABLE.has(res.status) || isGitHubRateLimit(res) || isRateLimited?.(res, body) === true;
    if (!limited) return { status: res.status, body, headers: res.headers };
    if (attempt >= attempts) throw new Error(`${init?.method ?? "GET"} ${url} failed after ${attempts} attempts (status ${res.status})`);
    const retryAfter = Number(res.headers.get("retry-after"));
    await sleep(retryAfter > 0 ? retryAfter * 1000 : backoffMs * 2 ** (attempt - 1));
  }
}

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
