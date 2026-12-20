import { cacheLife } from "next/cache";

/**
 * Dynasty trade values from RosterAudit (https://rosteraudit.com/developers/): free and keyless,
 * on one 0–10,000 scale for players and draft picks. Their one condition is a visible
 * "Values by RosterAudit.com" link wherever values are shown.
 */
export type DynastyValues = {
  /** Sleeper player id -> superflex value. */
  players: Record<string, number>;
  /** Future picks, by season, round and early/mid/late slot. */
  picks: { season: string; round: number; slot: "early" | "mid" | "late"; value: number }[];
  available: boolean;
};

export const RA_ATTRIBUTION = { text: "Values by RosterAudit.com", url: "https://rosteraudit.com" };
const UA = { "user-agent": "CharliesAlmanac/1.0 (+https://github.com/dracos-l/CharlieGift)" };

type RawValues = Record<string, { sf: number; "1qb": number } | string>;
type RawPicks = { picks: { pick_season: number; pick_round: number; pick_slot: string; val_sf: number }[] };

export function parseValues(values: RawValues | null, picks: RawPicks | null): DynastyValues {
  const players: Record<string, number> = {};
  for (const [id, v] of Object.entries(values ?? {})) if (typeof v === "object" && v) players[id] = v.sf;
  return {
    players,
    picks: (picks?.picks ?? []).map((p) => ({ season: String(p.pick_season), round: p.pick_round, slot: p.pick_slot as "early" | "mid" | "late", value: p.val_sf })),
    available: Object.keys(players).length > 0,
  };
}

async function load(): Promise<DynastyValues> {
  if (process.env.SLEEPER_FIXTURES === "1") {
    const { readFileSync, existsSync } = await import("node:fs");
    const { join } = await import("node:path");
    const f = (n: string) => join(process.cwd(), "fixtures", "values", n);
    const read = (n: string) => (existsSync(f(n)) ? JSON.parse(readFileSync(f(n), "utf8")) : null);
    return parseValues(read("values.json"), read("picks.json"));
  }
  try {
    const [v, p] = await Promise.all([
      fetch("https://rosteraudit.com/wp-json/ra/v1/rankings/values?format_key=sf_ppr", { headers: UA, signal: AbortSignal.timeout(6_000) }).then((r) => (r.ok ? r.json() : null)),
      fetch("https://rosteraudit.com/wp-json/ra/v1/picks", { headers: UA, signal: AbortSignal.timeout(6_000) }).then((r) => (r.ok ? r.json() : null)),
    ]);
    return parseValues(v, p);
  } catch {
    // Values are a bonus: if RosterAudit is down, trades still show players, picks and points.
    return { players: {}, picks: [], available: false };
  }
}

/** Refreshed at most once a day; RosterAudit's values move slowly. */
export async function getDynastyValues(): Promise<DynastyValues> {
  "use cache: remote";
  cacheLife("daily");
  return load();
}
