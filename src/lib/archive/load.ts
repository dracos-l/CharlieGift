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
  "use cache";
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

/** Every season of a league, following previous_league_id back (up to 10 seasons). */
export async function getArchive(leagueId: string): Promise<Archive | null> {
  "use cache";
  cacheLife("season");
  const [state, first, players] = await Promise.all([getNflState(), getLeague(leagueId), getPlayers()]);
  if (!first) return null;
  const raw: RawSeason[] = [];
  let league: League | null = first;
  for (let i = 0; league && i < 10; i++) {
    const current = league.season === state.season && league.status !== "complete";
    raw.push(current ? await getCurrentSeason(league.league_id, state.week) : await getPastSeason(league.league_id));
    const prev: string | null = league.previous_league_id;
    league = prev && prev !== "0" ? await getLeague(prev) : null;
  }
  return buildArchive(raw, players, { currentSeason: state.season, currentWeek: state.week });
}
