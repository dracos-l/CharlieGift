import type { Archive, Game } from "@/lib/archive/types";
import { resultFor, sum } from "./util";

export type CareerRow = {
  userId: string;
  seasons: number;
  titles: number;
  playoffs: number;
  wins: number;
  losses: number;
  ties: number;
  winPct: number;
  allPlayPct: number;
  pointsPerGame: number;
  active: boolean;
};

export function careerStandings(a: Archive): CareerRow[] {
  const current = a.seasons[0];
  const ids = Object.keys(a.managers).filter((id) => a.finishes.some((f) => f.userId === id));
  return ids
    .map((userId) => {
      let w = 0, l = 0, t = 0;
      const pts: number[] = [];
      for (const g of a.games) {
        const r = resultFor(g, userId);
        if (!r) continue;
        pts.push(r.me);
        if (r.r === "W") w++; else if (r.r === "L") l++; else t++;
      }
      // All-play across every regular-season week of every season.
      let apw = 0, apl = 0;
      const byWeek = new Map<string, number[]>();
      for (const tw of a.weeks) {
        const info = a.seasons.find((s) => s.season === tw.season);
        if (!info?.regularWeeks.includes(tw.week)) continue;
        const k = `${tw.season}-${tw.week}`;
        byWeek.set(k, [...(byWeek.get(k) ?? []), tw.points]);
      }
      for (const tw of a.weeks) {
        if (tw.userId !== userId) continue;
        const all = byWeek.get(`${tw.season}-${tw.week}`);
        if (!all) continue;
        apw += all.filter((p) => p < tw.points).length;
        apl += all.filter((p) => p > tw.points).length;
      }
      const fin = a.finishes.filter((f) => f.userId === userId);
      return {
        userId,
        seasons: fin.length,
        titles: a.seasons.filter((s) => s.championId === userId).length,
        playoffs: fin.filter((f) => f.madePlayoffs && a.seasons.find((s) => s.season === f.season)?.complete).length,
        wins: w, losses: l, ties: t,
        winPct: w + l + t ? (w + t / 2) / (w + l + t) : 0,
        allPlayPct: apw + apl ? apw / (apw + apl) : 0,
        pointsPerGame: pts.length ? sum(pts) / pts.length : 0,
        active: Object.values(current?.rosterOwner ?? {}).includes(userId),
      };
    })
    .sort((x, y) => y.titles - x.titles || y.winPct - x.winPct);
}

export type GameRecord = { label: string; value: string; userId: string; otherId?: string; season: string; week: number; detail?: string };

const fmt = (n: number) => n.toFixed(1);

export function singleGameRecords(a: Archive): GameRecord[] {
  const sides = a.games.flatMap((g) => [
    { g, me: g.a, them: g.b },
    { g, me: g.b, them: g.a },
  ]);
  const out: GameRecord[] = [];
  const by = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((best, x) => (f(x) > f(best) ? x : best), xs[0]);
  if (!sides.length) return out;
  const hi = by(sides, (s) => s.me.points);
  out.push({ label: "Highest score", value: fmt(hi.me.points), userId: hi.me.userId, season: hi.g.season, week: hi.g.week });
  const lo = by(sides, (s) => -s.me.points);
  out.push({ label: "Lowest score", value: fmt(lo.me.points), userId: lo.me.userId, season: lo.g.season, week: lo.g.week });
  const wins = sides.filter((s) => s.me.points > s.them.points);
  const blow = by(wins, (s) => s.me.points - s.them.points);
  out.push({ label: "Biggest blowout", value: `+${fmt(blow.me.points - blow.them.points)}`, userId: blow.me.userId, otherId: blow.them.userId, season: blow.g.season, week: blow.g.week });
  const close = by(wins, (s) => -(s.me.points - s.them.points));
  out.push({ label: "Narrowest win", value: `+${(close.me.points - close.them.points).toFixed(2)}`, userId: close.me.userId, otherId: close.them.userId, season: close.g.season, week: close.g.week });
  const losses = sides.filter((s) => s.me.points < s.them.points);
  const badLuck = by(losses, (s) => s.me.points);
  out.push({ label: "Most points in a loss", value: fmt(badLuck.me.points), userId: badLuck.me.userId, otherId: badLuck.them.userId, season: badLuck.g.season, week: badLuck.g.week });
  const streak = longestStreak(a);
  if (streak) out.push({ label: "Longest win streak", value: `${streak.length} games`, userId: streak.userId, season: streak.fromSeason, week: streak.fromWeek, detail: streak.label });
  return out;
}

const chrono = (x: Game, y: Game) => Number(x.season) - Number(y.season) || x.week - y.week;

export function longestStreak(a: Archive) {
  let best: { userId: string; length: number; fromSeason: string; fromWeek: number; label: string } | null = null;
  for (const userId of Object.keys(a.managers)) {
    const games = a.games.filter((g) => resultFor(g, userId)).sort(chrono);
    let run: Game[] = [];
    const close = () => {
      if (run.length && (!best || run.length > best.length)) {
        const f = run[0], l = run.at(-1)!;
        best = {
          userId, length: run.length, fromSeason: f.season, fromWeek: f.week,
          label: f.season === l.season ? `${f.season} · weeks ${f.week}–${l.week}` : `${f.season} wk ${f.week} – ${l.season} wk ${l.week}`,
        };
      }
      run = [];
    };
    for (const g of games) {
      if (resultFor(g, userId)!.r === "W") run.push(g); else close();
    }
    close();
  }
  return best as { userId: string; length: number; fromSeason: string; fromWeek: number; label: string } | null;
}

export type Champion = { season: string; championId: string; runnerUpId: string | null; score?: [number, number] };

export function champions(a: Archive): Champion[] {
  return a.seasons
    .filter((s) => s.championId)
    .map((s) => {
      const final = a.games.find((g) => g.season === s.season && g.placement === 1);
      const r = final ? resultFor(final, s.championId!) : null;
      return { season: s.season, championId: s.championId!, runnerUpId: s.runnerUpId, score: r ? [r.me, r.them] as [number, number] : undefined };
    });
}

export type HeadToHead = { wins: number; losses: number; ties: number; pointsFor: number; pointsAgainst: number };

/** h2h[a][b] = a's record against b, regular season and playoffs. */
export function headToHead(a: Archive): Record<string, Record<string, HeadToHead>> {
  const out: Record<string, Record<string, HeadToHead>> = {};
  const cell = (x: string, y: string) => ((out[x] ??= {})[y] ??= { wins: 0, losses: 0, ties: 0, pointsFor: 0, pointsAgainst: 0 });
  for (const g of a.games) {
    const A = cell(g.a.userId, g.b.userId), B = cell(g.b.userId, g.a.userId);
    A.pointsFor += g.a.points; A.pointsAgainst += g.b.points;
    B.pointsFor += g.b.points; B.pointsAgainst += g.a.points;
    if (g.a.points > g.b.points) { A.wins++; B.losses++; } else if (g.a.points < g.b.points) { A.losses++; B.wins++; } else { A.ties++; B.ties++; }
  }
  return out;
}

export function rivalryHighlights(a: Archive, userId: string, minGames = 3) {
  const h = headToHead(a);
  const mine = Object.entries(h[userId] ?? {}).map(([opp, r]) => ({ opp, ...r, games: r.wins + r.losses + r.ties }))
    .filter((r) => r.games >= minGames);
  const pct = (r: { wins: number; ties: number; games: number }) => (r.wins + r.ties / 2) / r.games;
  const nemesis = [...mine].sort((x, y) => pct(x) - pct(y) || y.games - x.games)[0] ?? null;
  const favourite = [...mine].sort((x, y) => pct(y) - pct(x) || y.games - x.games)[0] ?? null;
  // Closest series in the whole league: even record, smallest points gap.
  let closest: { a: string; b: string; wins: number; games: number; gap: number } | null = null;
  for (const [x, row] of Object.entries(h)) {
    for (const [y, r] of Object.entries(row)) {
      const games = r.wins + r.losses + r.ties;
      if (x >= y || games < minGames || r.wins !== r.losses) continue;
      const gap = Math.abs(r.pointsFor - r.pointsAgainst);
      if (!closest || gap < closest.gap) closest = { a: x, b: y, wins: r.wins, games, gap };
    }
  }
  return { nemesis, favourite, closest };
}
