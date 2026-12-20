import type { Archive } from "@/lib/archive/types";
import { mean, sd } from "./util";

export type StrengthRow = {
  userId: string;
  wins: number;
  losses: number;
  ties: number;
  allPlayWins: number;
  allPlayLosses: number;
  allPlayPct: number;
  pointsFor: number;
  pointsPerWeek: number;
  low: number;
  high: number;
  volatility: number;
  /** Actual wins minus expected wins (all-play % × games). */
  luck: number;
  /** 0–100: 50% all-play, 30% points per week (scaled across the league), 20% all-play over the last 3 weeks. */
  power: number;
  rank: number;
  /** Positive = moved up since last week. */
  movement: number;
};

function compute(a: Archive, season: string, upTo: number): Omit<StrengthRow, "movement">[] {
  const info = a.seasons.find((s) => s.season === season);
  if (!info) return [];
  const weeks = info.regularWeeks.filter((w) => w <= upTo);
  if (!weeks.length) return [];
  const users = [...new Set(Object.values(info.rosterOwner))];
  const scores = new Map<number, Map<string, number>>();
  for (const tw of a.weeks) {
    if (tw.season !== season || !weeks.includes(tw.week)) continue;
    if (!scores.has(tw.week)) scores.set(tw.week, new Map());
    scores.get(tw.week)!.set(tw.userId, tw.points);
  }
  const recent = new Set(weeks.slice(-3));
  const rows = users.map((userId) => {
    let apw = 0, apl = 0, rw = 0, rl = 0;
    const pts: number[] = [];
    for (const w of weeks) {
      const wk = scores.get(w);
      const mine = wk?.get(userId);
      if (wk == null || mine == null) continue;
      pts.push(mine);
      for (const [other, p] of wk) {
        if (other === userId) continue;
        const win = mine > p ? 1 : 0, loss = mine < p ? 1 : 0;
        apw += win; apl += loss;
        if (recent.has(w)) { rw += win; rl += loss; }
      }
    }
    let wins = 0, losses = 0, ties = 0;
    for (const g of a.games) {
      if (g.season !== season || g.kind !== "regular" || g.week > upTo) continue;
      const me = g.a.userId === userId ? g.a : g.b.userId === userId ? g.b : null;
      if (!me) continue;
      const them = me === g.a ? g.b : g.a;
      if (me.points > them.points) wins++; else if (me.points < them.points) losses++; else ties++;
    }
    const games = wins + losses + ties;
    const apPct = apw + apl ? apw / (apw + apl) : 0;
    const recentPct = rw + rl ? rw / (rw + rl) : apPct;
    return {
      userId, wins, losses, ties, allPlayWins: apw, allPlayLosses: apl, allPlayPct: apPct,
      pointsFor: pts.reduce((x, y) => x + y, 0), pointsPerWeek: mean(pts),
      low: pts.length ? Math.min(...pts) : 0, high: pts.length ? Math.max(...pts) : 0, volatility: sd(pts),
      luck: wins + ties / 2 - apPct * games, recentPct, power: 0, rank: 0,
    };
  });
  const ppws = rows.map((r) => r.pointsPerWeek);
  const lo = Math.min(...ppws), hi = Math.max(...ppws);
  for (const r of rows) {
    const scaled = hi > lo ? (r.pointsPerWeek - lo) / (hi - lo) : 0.5;
    r.power = Math.round(100 * (0.5 * r.allPlayPct + 0.3 * scaled + 0.2 * r.recentPct));
  }
  rows.sort((x, y) => y.power - x.power || y.pointsFor - x.pointsFor);
  rows.forEach((r, i) => (r.rank = i + 1));
  return rows.map((r) => {
    const { recentPct, ...rest } = r;
    void recentPct;
    return rest;
  });
}

/** Power rankings for a season, as of its last completed regular-season week. */
export function powerRankings(a: Archive, season: string): { asOfWeek: number; rows: StrengthRow[] } {
  const info = a.seasons.find((s) => s.season === season);
  const last = info?.regularWeeks.at(-1) ?? 0;
  const now = compute(a, season, last);
  const before = new Map(compute(a, season, last - 1).map((r) => [r.userId, r.rank]));
  return {
    asOfWeek: last,
    rows: now.map((r) => ({ ...r, movement: before.has(r.userId) ? before.get(r.userId)! - r.rank : 0 })),
  };
}
