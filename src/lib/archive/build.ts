import type { BracketMatch, Player } from "@/lib/sleeper/types";
import type { Archive, Game, Manager, RawSeason, SeasonFinish, SeasonInfo, TeamWeek } from "./types";

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Turn raw Sleeper seasons (newest first) into one normalized archive.
 * `currentWeek` is the NFL week in progress: weeks at or after it in the current season are not final yet.
 */
export function buildArchive(
  raw: RawSeason[],
  players: Record<string, Player>,
  opts: { currentSeason: string; currentWeek: number },
): Archive {
  const managers: Record<string, Manager> = {};
  const seasons: SeasonInfo[] = [];
  const weeks: TeamWeek[] = [];
  const games: Game[] = [];
  const finishes: SeasonFinish[] = [];
  const transactions: Archive["transactions"] = [];
  const draftPicks: Archive["draftPicks"] = [];
  const drafts: Archive["drafts"] = [];

  for (const s of raw) {
    const { league } = s;
    const season = league.season;
    const pws = league.settings.playoff_week_start ?? 15;
    const playoffTeams = league.settings.playoff_teams ?? 6;
    const isCurrent = season === opts.currentSeason;
    const final = (week: number) => !isCurrent || week < opts.currentWeek;

    // Managers and roster ownership.
    const rosterOwner: Record<number, string> = {};
    for (const r of s.rosters) if (r.owner_id) rosterOwner[r.roster_id] = r.owner_id;
    for (const u of s.users) {
      const m = (managers[u.user_id] ??= { userId: u.user_id, name: u.display_name, avatar: u.avatar, teamNames: {}, seasons: [] });
      m.teamNames[season] = u.metadata?.team_name?.trim() || u.display_name;
      if (!m.seasons.includes(season)) m.seasons.push(season);
      if (!m.avatar) m.avatar = u.avatar;
    }

    // Weekly team scores, regular season and playoffs.
    const weekNums = Object.keys(s.matchups).map(Number).sort((a, b) => a - b);
    for (const week of weekNums) {
      if (!final(week)) continue;
      for (const m of s.matchups[String(week)]) {
        const userId = rosterOwner[m.roster_id];
        if (!userId) continue;
        weeks.push({
          season, week, userId, rosterId: m.roster_id, points: round2(m.points ?? 0),
          starters: m.starters ?? [], startersPoints: m.starters_points ?? [],
          players: m.players ?? [], playersPoints: m.players_points ?? {},
        });
      }
    }
    const regularWeeks = weekNums.filter((w) => w < pws && final(w) && s.matchups[String(w)].some((m) => m.points > 0));

    // Regular-season games: rosters sharing a matchup_id.
    for (const week of regularWeeks) {
      const byId = new Map<number, typeof s.matchups[string]>();
      for (const m of s.matchups[String(week)]) {
        if (m.matchup_id == null) continue;
        byId.set(m.matchup_id, [...(byId.get(m.matchup_id) ?? []), m]);
      }
      for (const pair of byId.values()) {
        if (pair.length !== 2) continue;
        const [x, y] = pair;
        const a = rosterOwner[x.roster_id], b = rosterOwner[y.roster_id];
        if (!a || !b) continue;
        games.push({ season, week, kind: "regular", a: { userId: a, points: round2(x.points) }, b: { userId: b, points: round2(y.points) } });
      }
    }

    // Playoff games: decided winners-bracket matches; round r is played in week pws + r - 1.
    const pointsIn = (week: number, rosterId: number) =>
      s.matchups[String(week)]?.find((m) => m.roster_id === rosterId)?.points ?? 0;
    for (const b of s.winners) {
      if (b.w == null || b.t1 == null || b.t2 == null) continue;
      const week = pws + b.r - 1;
      const a = rosterOwner[b.t1], c = rosterOwner[b.t2];
      if (!a || !c) continue;
      games.push({
        season, week, kind: "playoff", placement: b.p,
        a: { userId: a, points: round2(pointsIn(week, b.t1)) }, b: { userId: c, points: round2(pointsIn(week, b.t2)) },
      });
    }

    // Final places from the bracket: each placement match (p) decides places p and p + 1.
    const place: Record<string, number> = {};
    for (const b of s.winners as BracketMatch[]) {
      if (b.p == null || b.w == null || b.l == null) continue;
      if (rosterOwner[b.w]) place[rosterOwner[b.w]] = b.p;
      if (rosterOwner[b.l]) place[rosterOwner[b.l]] = b.p + 1;
    }
    const champ = s.winners.find((b) => b.p === 1);
    const championId = champ?.w != null ? rosterOwner[champ.w] ?? null : null;
    const runnerUpId = champ?.l != null ? rosterOwner[champ.l] ?? null : null;

    // Regular-season standings from our own game list (wins, then points for).
    const table = new Map<string, { w: number; l: number; t: number; pf: number }>();
    for (const uid of Object.values(rosterOwner)) table.set(uid, { w: 0, l: 0, t: 0, pf: 0 });
    for (const g of games) {
      if (g.season !== season || g.kind !== "regular") continue;
      const A = table.get(g.a.userId)!, B = table.get(g.b.userId)!;
      A.pf += g.a.points; B.pf += g.b.points;
      if (g.a.points > g.b.points) { A.w++; B.l++; } else if (g.a.points < g.b.points) { B.w++; A.l++; } else { A.t++; B.t++; }
    }
    const ranked = [...table.entries()].sort((x, y) => y[1].w - x[1].w || y[1].pf - x[1].pf);
    const playoffIds = new Set<string>();
    for (const b of s.winners) for (const t of [b.t1, b.t2]) if (t != null && rosterOwner[t]) playoffIds.add(rosterOwner[t]);
    ranked.forEach(([userId, r], i) => finishes.push({
      season, userId, wins: r.w, losses: r.l, ties: r.t, pointsFor: round2(r.pf), regularRank: i + 1,
      madePlayoffs: playoffIds.size ? playoffIds.has(userId) : i < playoffTeams,
      playoffPlace: place[userId] ?? null,
    }));

    for (const [week, list] of Object.entries(s.transactions)) {
      for (const t of list) if (t.status === "complete") transactions.push({ ...t, week: Number(week), season });
    }
    for (const list of Object.values(s.draftPicks)) for (const p of list) draftPicks.push({ ...p, season });
    for (const d of s.drafts) drafts.push({ ...d, season });

    seasons.push({
      season, leagueId: league.league_id, name: league.name, status: league.status, teams: league.total_rosters,
      playoffWeekStart: pws, playoffTeams, rosterPositions: league.roster_positions, regularWeeks,
      complete: league.status === "complete" || championId != null, championId, runnerUpId, rosterOwner,
    });
  }

  seasons.sort((a, b) => Number(b.season) - Number(a.season));
  return {
    leagueId: seasons[0]?.leagueId ?? "",
    name: seasons[0]?.name ?? "",
    seasons, managers, weeks, games, finishes, transactions, draftPicks, drafts,
    tradedPicks: raw.find((r) => r.league.season === seasons[0]?.season)?.tradedPicks ?? [],
    players,
  };
}
