import type { Archive, TeamWeek } from "@/lib/archive/types";
import { optimalPoints } from "./lineup";
import { resultFor, sum } from "./util";

export function benchPoints(a: Archive, tw: TeamWeek): number {
  const info = a.seasons.find((s) => s.season === tw.season);
  if (!info) return 0;
  return Math.max(0, optimalPoints(info.rosterPositions, tw.players, tw.playersPoints, a.players) - tw.points);
}

/** Weeks that count for bench and lineup stats: regular season only. */
export const regularWeeks = (a: Archive, season?: string) =>
  a.weeks.filter((tw) => (!season || tw.season === season) && a.seasons.find((s) => s.season === tw.season)?.regularWeeks.includes(tw.week));

export function highsAndLows(a: Archive, userId: string) {
  const mineWeeks = regularWeeks(a).filter((tw) => tw.userId === userId);
  const games = a.games.map((g) => ({ g, r: resultFor(g, userId) })).filter((x) => x.r) as { g: (typeof a.games)[number]; r: NonNullable<ReturnType<typeof resultFor>> }[];
  const best = [...games].sort((x, y) => y.r.me - x.r.me)[0];
  const worst = [...games].sort((x, y) => x.r.me - y.r.me)[0];
  const bigWin = games.filter((x) => x.r.r === "W").sort((x, y) => y.r.me - y.r.them - (x.r.me - x.r.them))[0];
  const tough = games.filter((x) => x.r.r === "L").sort((x, y) => y.r.me - x.r.me)[0];
  const bench = mineWeeks.map((tw) => benchPoints(a, tw));
  return { best, worst, bigWin, tough, benchTotal: sum(bench), benchPerWeek: bench.length ? sum(bench) / bench.length : 0 };
}

export function mostStarted(a: Archive, userId: string, limit = 5) {
  const tally = new Map<string, { starts: number; points: number }>();
  for (const tw of a.weeks) {
    if (tw.userId !== userId) continue;
    tw.starters.forEach((pid, i) => {
      if (!pid || pid === "0") return;
      const t = tally.get(pid) ?? { starts: 0, points: 0 };
      t.starts++;
      t.points += tw.startersPoints[i] ?? tw.playersPoints[pid] ?? 0;
      tally.set(pid, t);
    });
  }
  return [...tally.entries()]
    .map(([pid, t]) => ({ playerId: pid, name: a.players[pid]?.name ?? pid, pos: a.players[pid]?.pos ?? "", ...t }))
    .sort((x, y) => y.starts - x.starts || y.points - x.points)
    .slice(0, limit);
}

/** Points each side of a trade scored as starters for its new team, from the trade week to season end. */
export function tradeResults(a: Archive) {
  return a.transactions
    .filter((t) => t.type === "trade")
    .map((t) => {
      const info = a.seasons.find((s) => s.season === t.season);
      const owner = (rid: number) => info?.rosterOwner[rid];
      const sides = t.roster_ids.map((rid) => {
        const userId = owner(rid) ?? "";
        const got = Object.entries(t.adds ?? {}).filter(([, to]) => to === rid).map(([pid]) => pid);
        const picks = t.draft_picks.filter((p) => p.owner_id === rid);
        const points = sum(
          a.weeks
            .filter((tw) => tw.season === t.season && tw.userId === userId && tw.week >= (t.week ?? t.leg))
            .flatMap((tw) => tw.starters.map((pid, i) => (got.includes(pid) ? tw.startersPoints[i] ?? 0 : 0))),
        );
        return { userId, players: got.map((pid) => a.players[pid]?.name ?? pid), picks, points };
      });
      return { id: t.transaction_id, season: t.season, week: t.week ?? t.leg, sides };
    });
}

export function tradeSummary(a: Archive, userId: string) {
  const trades = tradeResults(a).filter((t) => t.sides.some((s) => s.userId === userId));
  const net = sum(trades.map((t) => {
    const me = t.sides.find((s) => s.userId === userId)!;
    const others = sum(t.sides.filter((s) => s.userId !== userId).map((s) => s.points));
    return me.points - others;
  }));
  return { count: trades.length, net };
}

export function moveSummary(a: Archive, userId: string) {
  let adds = 0, faab = 0;
  for (const t of a.transactions) {
    if (t.type !== "waiver" && t.type !== "free_agent") continue;
    const info = a.seasons.find((s) => s.season === t.season);
    for (const rid of Object.values(t.adds ?? {})) if (info?.rosterOwner[rid] === userId) adds++;
    if (t.type === "waiver" && t.roster_ids.some((r) => info?.rosterOwner[r] === userId)) faab += t.settings?.waiver_bid ?? 0;
  }
  return { adds, faab };
}

/** Season points for every player who appeared on any roster, by player id. */
export function seasonPlayerPoints(a: Archive, season: string) {
  const pts = new Map<string, number>();
  for (const tw of regularWeeks(a, season)) {
    for (const [pid, p] of Object.entries(tw.playersPoints)) pts.set(pid, (pts.get(pid) ?? 0) + p);
  }
  return pts;
}

/** Positional finish rank for every player who scored that season (RB1, WR12…). */
export function positionalRanks(a: Archive, season: string) {
  const pts = seasonPlayerPoints(a, season);
  const byPos = new Map<string, string[]>();
  for (const pid of pts.keys()) {
    const pos = a.players[pid]?.pos ?? "";
    byPos.set(pos, [...(byPos.get(pos) ?? []), pid]);
  }
  const rank = new Map<string, number>();
  for (const list of byPos.values()) list.sort((x, y) => (pts.get(y) ?? 0) - (pts.get(x) ?? 0)).forEach((pid, i) => rank.set(pid, i + 1));
  return rank;
}

/**
 * Every pick of a season: where it went among its position in that draft (draftRank), where it finished among
 * the same draft class (classRank) and among all players (finishRank).
 * value = draftRank / classRank: above 1 means the player beat his draft slot.
 */
export function draftValues(a: Archive, season: string) {
  const finish = positionalRanks(a, season);
  const pts = seasonPlayerPoints(a, season);
  const picks = a.draftPicks.filter((p) => p.season === season).sort((x, y) => x.pick_no - y.pick_no);
  const posOf = (pid: string, fallback?: string) => a.players[pid]?.pos ?? fallback ?? "";
  const seen = new Map<string, number>();
  const draftRank = new Map<string, number>();
  for (const p of picks) {
    const pos = posOf(p.player_id, p.metadata.position);
    seen.set(pos, (seen.get(pos) ?? 0) + 1);
    draftRank.set(p.player_id, seen.get(pos)!);
  }
  const classRank = new Map<string, number>();
  const byPos = new Map<string, string[]>();
  for (const p of picks) {
    if (!pts.has(p.player_id)) continue;
    const pos = posOf(p.player_id, p.metadata.position);
    byPos.set(pos, [...(byPos.get(pos) ?? []), p.player_id]);
  }
  for (const list of byPos.values()) list.sort((x, y) => (pts.get(y) ?? 0) - (pts.get(x) ?? 0)).forEach((pid, i) => classRank.set(pid, i + 1));
  return picks.map((p) => {
    const pos = posOf(p.player_id, p.metadata.position);
    const dr = draftRank.get(p.player_id)!;
    const cr = classRank.get(p.player_id) ?? null;
    return { pick: p, pos, draftRank: dr, classRank: cr, finishRank: finish.get(p.player_id) ?? null, value: cr ? dr / cr : 0 };
  });
}

/** A drafted player "hit" if he finished inside the starter cutoff at his position that season. */
export function draftHitRate(a: Archive, userId: string) {
  let picks = 0, hits = 0;
  let best: { name: string; season: string; round: number; pos: string; draftRank: number; classRank: number; value: number } | null = null;
  for (const info of a.seasons) {
    const teams = info.teams;
    const superflex = info.rosterPositions.includes("SUPER_FLEX");
    const cutoff: Record<string, number> = { QB: superflex ? teams * 2 : teams, RB: teams * 2.5, WR: teams * 3.5, TE: teams * 1.2, K: teams, DEF: teams };
    for (const d of draftValues(a, info.season)) {
      if (d.pick.picked_by !== userId) continue;
      picks++;
      if (d.finishRank && d.finishRank <= (cutoff[d.pos] ?? teams)) hits++;
      if (d.classRank && (!best || d.value > best.value)) {
        best = { name: a.players[d.pick.player_id]?.name ?? d.pick.player_id, season: info.season, round: d.pick.round, pos: d.pos, draftRank: d.draftRank, classRank: d.classRank, value: d.value };
      }
    }
  }
  return { picks, hits, best };
}

export function seasonCards(a: Archive, userId: string) {
  return a.finishes
    .filter((f) => f.userId === userId)
    .sort((x, y) => Number(x.season) - Number(y.season))
    .map((f) => {
      const info = a.seasons.find((s) => s.season === f.season)!;
      return { ...f, complete: info.complete, champion: info.championId === userId };
    });
}
