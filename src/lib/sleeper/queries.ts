import { cacheLife, cacheTag } from "next/cache";
import type { RawSeason } from "@/lib/archive/types";
import { sleeperFetch } from "./client";
import type { BracketMatch, Draft, DraftPick, League, LeagueUser, Matchup, NflState, Player, RawPlayer, Roster, TradedPick, Transaction, User } from "./types";

export async function getNflState() {
  "use cache: remote";
  cacheLife("season");
  return sleeperFetch<NflState>("/state/nfl");
}

export async function getUser(username: string) {
  "use cache: remote";
  cacheLife("daily");
  return sleeperFetch<User | null>(`/user/${username}`);
}

export async function getUserLeagues(userId: string, season: string) {
  "use cache: remote";
  cacheLife("season");
  return (await sleeperFetch<League[] | null>(`/user/${userId}/leagues/nfl/${season}`)) ?? [];
}

export async function getLeague(leagueId: string) {
  "use cache: remote";
  cacheLife("season");
  return sleeperFetch<League | null>(`/league/${leagueId}`);
}

/** Slim map of every NFL player. Fetched at most once a day, as Sleeper asks. */
export async function getPlayers(): Promise<Record<string, Player>> {
  "use cache: remote";
  cacheLife("daily");
  cacheTag("players");
  const all = await sleeperFetch<Record<string, RawPlayer>>("/players/nfl");
  const slim: Record<string, Player> = {};
  const FANTASY = new Set(["QB", "RB", "WR", "TE", "K", "DEF", "DL", "LB", "DB", "DE", "DT", "CB", "S"]);
  for (const [id, p] of Object.entries(all)) {
    if (!p.position || !FANTASY.has(p.position)) continue;
    slim[id] = {
      name: p.full_name ?? ([p.first_name, p.last_name].filter(Boolean).join(" ") || id),
      pos: p.position,
      team: p.team,
      positions: p.fantasy_positions ?? [p.position],
    };
  }
  return slim;
}

async function fetchSeason(leagueId: string, maxWeek: number): Promise<RawSeason> {
  const get = <T,>(p: string) => sleeperFetch<T>(`/league/${leagueId}${p}`);
  const [league, users, rosters, winners, losers, tradedPicks, drafts] = await Promise.all([
    get<League>(""), get<LeagueUser[]>("/users"), get<Roster[]>("/rosters"),
    get<BracketMatch[] | null>("/winners_bracket"), get<BracketMatch[] | null>("/losers_bracket"),
    get<TradedPick[]>("/traded_picks"), get<Draft[]>("/drafts"),
  ]);
  const weeks = Array.from({ length: maxWeek }, (_, i) => i + 1);
  const [m, t] = await Promise.all([
    Promise.all(weeks.map((w) => get<Matchup[]>(`/matchups/${w}`))),
    Promise.all(weeks.map((w) => get<Transaction[]>(`/transactions/${w}`))),
  ]);
  const matchups: RawSeason["matchups"] = {}, transactions: RawSeason["transactions"] = {};
  weeks.forEach((w, i) => {
    if (m[i]?.length) matchups[w] = m[i];
    if (t[i]?.length) transactions[w] = t[i];
  });
  // The league's draft list omits slot_to_roster_id, which ties traded picks to the player drafted.
  const detailed = await Promise.all((drafts ?? []).map(async (d) => ({ ...d, ...(await sleeperFetch<Draft>(`/draft/${d.draft_id}`)) })));
  const draftPicks: RawSeason["draftPicks"] = {};
  for (const d of detailed) draftPicks[d.draft_id] = await sleeperFetch<DraftPick[]>(`/draft/${d.draft_id}/picks`);
  return { league, users, rosters, matchups, winners: winners ?? [], losers: losers ?? [], transactions, tradedPicks, drafts: detailed, draftPicks };
}

/**
 * Each season is its own remote cache entry (about 0.5 MB), well under Vercel Runtime Cache's 2 MB item limit
 * however many seasons the league has. A finished season never changes, so it is kept for a year.
 */
export async function getPastSeason(leagueId: string): Promise<RawSeason> {
  "use cache: remote";
  cacheLife("archive");
  return fetchSeason(leagueId, 18);
}

export async function getCurrentSeason(leagueId: string, week: number): Promise<RawSeason> {
  "use cache: remote";
  cacheLife("season");
  return fetchSeason(leagueId, Math.min(18, Math.max(1, week)));
}
