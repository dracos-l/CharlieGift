import { cacheLife } from "next/cache";
import { siteConfig } from "@/site.config";
import { getCurrentSeason, getLeague, getNflState, getPastSeason, getPlayers, getUser, getUserLeagues } from "@/lib/sleeper/queries";
import type { League } from "@/lib/sleeper/types";
import { buildArchive } from "./build";
import type { Archive, RawSeason } from "./types";

export type SiteContext = {
  userId: string;
  season: string;
  week: number;
  leagues: League[];
  mainLeagueId: string | null;
};

/** The site owner, their leagues this season, and which one is home. */
export async function getSiteContext(): Promise<SiteContext> {
  "use cache: remote";
  cacheLife("season");
  const [state, user] = await Promise.all([getNflState(), getUser(siteConfig.sleeperUsername)]);
  if (!user) throw new Error(`Sleeper user "${siteConfig.sleeperUsername}" not found`);
  const leagues = (await getUserLeagues(user.user_id, state.league_season)).filter((l) => l.name && l.name !== "null");
  const wanted = siteConfig.mainLeagueName.toLowerCase();
  const main =
    leagues.find((l) => l.name.toLowerCase() === wanted) ??
    leagues.find((l) => l.name.toLowerCase().includes(wanted)) ??
    leagues.find((l) => l.status === "in_season" || l.status === "post_season") ??
    leagues[0];
  return { userId: user.user_id, season: state.league_season, week: state.week, leagues, mainLeagueId: main?.league_id ?? null };
}

/**
 * Every season of a league, following previous_league_id back (up to 10 seasons).
 * Built in memory from the remotely cached seasons: cheap to rebuild, too big (and growing) for one cache item.
 */
export async function getArchive(leagueId: string): Promise<Archive | null> {
  "use cache";
  cacheLife("season");
  const [state, first, players] = await Promise.all([getNflState(), getLeague(leagueId), getPlayers()]);
  if (!first) return null;
  // Walk the season chain first (one small call each), then load every season in parallel.
  const chain: League[] = [];
  let league: League | null = first;
  for (let i = 0; league && i < 10; i++) {
    chain.push(league);
    const prev: string | null = league.previous_league_id;
    league = prev && prev !== "0" ? await getLeague(prev) : null;
  }
  const raw: RawSeason[] = await Promise.all(
    chain.map((l) =>
      l.season === state.season && l.status !== "complete" ? getCurrentSeason(l.league_id, state.week) : getPastSeason(l.league_id),
    ),
  );
  // Keep only players this league has used, so the cached archive stays small.
  const used = new Set<string>();
  for (const s of raw) {
    for (const r of s.rosters) for (const p of r.players ?? []) used.add(p);
    for (const list of Object.values(s.matchups)) for (const m of list) for (const p of m.players ?? []) used.add(p);
    for (const list of Object.values(s.draftPicks)) for (const p of list) used.add(p.player_id);
    for (const list of Object.values(s.transactions)) for (const t of list) for (const p of Object.keys(t.adds ?? {})) used.add(p);
  }
  const slim = Object.fromEntries([...used].map((id) => [id, players[id] ?? { name: id, pos: "DEF", team: id, positions: ["DEF"] }]));
  return buildArchive(raw, slim, { currentSeason: state.season, currentWeek: state.week });
}
