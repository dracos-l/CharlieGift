import type { Archive } from "@/lib/archive/types";
import { benchPoints, draftValues, moveSummary, regularWeeks, tradeResults } from "./managers";
import { powerRankings } from "./strength";
import { resultFor } from "./util";
import { signed } from "@/lib/format";

export type Award = { key: string; title: string; userId: string; stat: string; why: string };

const top = <T,>(xs: T[], f: (x: T) => number) => [...xs].sort((x, y) => f(y) - f(x))[0];

export function seasonAwards(a: Archive, season: string) {
  const { rows } = powerRankings(a, season);
  if (!rows.length) return { awards: [] as Award[], tradeOfYear: null };
  const f1 = (n: number) => n.toFixed(1);
  const awards: Award[] = [];
  const mvp = top(rows, (r) => r.pointsFor);
  awards.push({ key: "mvp", title: "MVP", userId: mvp.userId, stat: `${Math.round(mvp.pointsFor).toLocaleString()} pts`, why: "Most points scored this season" });
  const unlucky = top(rows, (r) => -r.luck);
  awards.push({ key: "unluckiest", title: "Unluckiest", userId: unlucky.userId, stat: `${signed(unlucky.luck)} wins`, why: "Fewest wins compared with how they scored" });
  const lucky = top(rows, (r) => r.luck);
  awards.push({ key: "horseshoe", title: "Horseshoe", userId: lucky.userId, stat: `${signed(lucky.luck)} wins`, why: "More wins than the scoring deserved" });

  const bench = new Map<string, number>();
  for (const tw of regularWeeks(a, season)) bench.set(tw.userId, (bench.get(tw.userId) ?? 0) + benchPoints(a, tw));
  const bw = top([...bench.entries()], ([, v]) => v);
  if (bw) awards.push({ key: "bench", title: "Bench Warmer", userId: bw[0], stat: `${Math.round(bw[1])} pts`, why: "Most points left on the bench" });

  const boom = top(rows, (r) => r.volatility);
  awards.push({ key: "boom", title: "Boom or Bust", userId: boom.userId, stat: `±${f1(boom.volatility)}`, why: "Biggest week-to-week swings" });
  const steady = top(rows, (r) => -r.volatility);
  awards.push({ key: "steady", title: "Mr. Consistent", userId: steady.userId, stat: `±${f1(steady.volatility)}`, why: "Smallest week-to-week swings" });

  const heart = new Map<string, number>();
  for (const g of a.games) {
    if (g.season !== season || g.kind !== "regular") continue;
    for (const uid of [g.a.userId, g.b.userId]) {
      const r = resultFor(g, uid)!;
      if (r.r === "L" && r.them - r.me < 5) heart.set(uid, (heart.get(uid) ?? 0) + 1);
    }
  }
  const hk = top([...heart.entries()], ([, v]) => v);
  if (hk) awards.push({ key: "heartbreak", title: "Heartbreak Kid", userId: hk[0], stat: `${hk[1]} ${hk[1] === 1 ? "loss" : "losses"}`, why: "Losses by under 5 points" });

  const seasonOnly = { ...a, transactions: a.transactions.filter((t) => t.season === season) };
  const adds = rows.map((r) => ({ userId: r.userId, ...moveSummary(seasonOnly, r.userId) }));
  const hawk = top(adds, (x) => x.adds);
  awards.push({ key: "hawk", title: "Waiver Hawk", userId: hawk.userId, stat: `${hawk.adds} adds`, why: "Most free-agent and waiver pickups" });

  // Draft steal: the pick that most beat its slot among players at his position.
  const steal = top(draftValues(a, season).filter((d) => d.classRank && d.draftRank >= 3), (d) => d.value);
  if (steal && steal.value > 1) {
    awards.push({
      key: "steal", title: "Draft Steal", userId: steal.pick.picked_by,
      stat: `${steal.pos}${steal.draftRank} → ${steal.pos}${steal.classRank}`,
      why: `${a.players[steal.pick.player_id]?.name ?? "A pick"}, round ${steal.pick.round}: drafted as this class's ${steal.pos}${steal.draftRank}, finished ${steal.pos}${steal.classRank}`,
    });
  }

  const trades = tradeResults(a).filter((t) => t.season === season && t.sides.length === 2);
  const bothPlayers = trades.filter((t) => t.sides.every((s) => s.players.length));
  const pool = bothPlayers.length ? bothPlayers : trades;
  const toy = top(pool, (t) => Math.abs(t.sides[0].points - t.sides[1].points));
  const tradeOfYear = toy ? { ...toy, sides: [...toy.sides].sort((x, y) => y.points - x.points) } : null;
  return { awards, tradeOfYear };
}
