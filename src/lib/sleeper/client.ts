const BASE = "https://api.sleeper.app/v1";
const RETRYABLE = new Set([429, 500, 502, 503, 504]);

export class SleeperError extends Error {
  constructor(public status: number, public path: string) {
    super(`Sleeper ${status} on ${path}`);
  }
}

/** One GET against the Sleeper API, with a single retry on rate limits and server errors. */
export async function sleeperFetch<T>(path: string): Promise<T> {
  if (process.env.SLEEPER_FIXTURES === "1") {
    const { fixtureResponse } = await import("./fixture-mode");
    return fixtureResponse(path) as T;
  }
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      // A slow Sleeper must not hang the page: give up after 10 s (and retry once).
      res = await fetch(BASE + path, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(10_000) });
    } catch (e) {
      if (attempt === 0) continue;
      throw new SleeperError(0, `${path} (${e instanceof Error ? e.name : "network error"})`);
    }
    if (res.ok) {
      // Sleeper answers unknown ids with 200 + `null`.
      return (await res.json()) as T;
    }
    if (attempt === 0 && RETRYABLE.has(res.status)) {
      await new Promise((r) => setTimeout(r, 600));
      continue;
    }
    throw new SleeperError(res.status, path);
  }
}

export const avatarUrl = (id: string | null | undefined, thumb = true) =>
  id ? `https://sleepercdn.com/avatars/${thumb ? "thumbs/" : ""}${id}` : null;
