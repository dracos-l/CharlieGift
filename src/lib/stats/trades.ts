import type { Archive } from "@/lib/archive/types";
import type { DynastyValues } from "@/lib/values/rosteraudit";
import { powerRankings } from "./strength";

export type TradeAsset =
  | { kind: "faab"; amount: number; value: 0; points: 0 }
  | { kind: "player"; playerId: string; name: string; pos: string; value: number; points: number }
  | {
      kind: "pick"; season: string; round: number; fromUserId: string | null; value: number; points: number;
      /** The player taken with this pick, once the draft has happened. */
      became: { playerId: string; name: string; pos: string; slot: string } | null;
      /** early/mid/late guess for a future pick. */
      tier: "early" | "mid" | "late" | null;
    };

export type TradeSide = { userId: string; received: TradeAsset[]; value: number; points: number };

export type Trade = {
  id: string;
  season: string;
  week: number;
  created: number;
  sides: TradeSide[];
  /** Side with the higher value today, unless the gap is under 10%. */
  winnerId: string | null;
  valueGap: number;
};

const ROUND = ["", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th"];
export const roundName = (r: number) => ROUND[r] ?? `R${r}`;

/**
 * Every completed trade in the league's history, graded two ways:
 * - value: what each side received is worth today (RosterAudit dynasty values; used picks count as the player drafted)
 * - points: what those players have scored as starters for the receiving manager since the trade
 */
export function leagueTrades(a: Archive, values: DynastyValues): Trade[] {
  const newest = a.seasons[0];
  const ownerOf = (season: string, rid: number) => a.seasons.find((s) => s.season === season)?.rosterOwner[rid] ?? null;

  // Early/mid/late tier for future picks: from the original team's current power rank.
  const ranks = new Map<number, number>();
  const pr = powerRankings(a, a.seasons.find((s) => s.regularWeeks.length)?.season ?? newest.season).rows;
  for (const r of pr) {
    const rid = Object.entries(newest.rosterOwner).find(([, u]) => u === r.userId)?.[0];
    if (rid) ranks.set(Number(rid), r.rank);
  }
  const tierFor = (rid: number, season: string): "early" | "mid" | "late" => {
    if (Number(season) > Number(newest.season) + 1) return "mid";
    const rank = ranks.get(rid);
    if (!rank) return "mid";
    const third = newest.teams / 3;
    return rank > newest.teams - third ? "early" : rank <= third ? "late" : "mid";
  };

  // Points a player scored as a starter for a manager, from (season, week) onward.
  const startedPoints = (playerId: string, userId: string, season: string, week: number) => {
    let total = 0;
    for (const tw of a.weeks) {
      if (tw.userId !== userId) continue;
      if (Number(tw.season) < Number(season) || (tw.season === season && tw.week < week)) continue;
      const i = tw.starters.indexOf(playerId);
      if (i >= 0) total += tw.startersPoints[i] ?? tw.playersPoints[playerId] ?? 0;
    }
    return Math.round(total * 10) / 10;
  };

  const resolvePick = (season: string, round: number, origRid: number) => {
    const draft = a.drafts.find((d) => d.season === season);
    if (!draft || draft.status !== "complete" || !draft.slot_to_roster_id) return null;
    const slot = Object.entries(draft.slot_to_roster_id).find(([, rid]) => rid === origRid)?.[0];
    if (!slot) return null;
    const pick = a.draftPicks.find((p) => p.season === season && p.round === round && p.draft_slot === Number(slot));
    if (!pick) return null;
    const pl = a.players[pick.player_id];
    return { playerId: pick.player_id, name: pl?.name ?? pick.player_id, pos: pl?.pos ?? pick.metadata.position ?? "", slot: `${round}.${String(slot).padStart(2, "0")}` };
  };

  const trades = a.transactions
    .filter((t) => t.type === "trade")
    .map((t): Trade => {
      const week = t.week ?? t.leg;
      const sides: TradeSide[] = t.roster_ids.map((rid) => {
        const userId = ownerOf(t.season, rid) ?? "";
        const received: TradeAsset[] = [];
        for (const [pid, to] of Object.entries(t.adds ?? {})) {
          if (to !== rid) continue;
          const pl = a.players[pid];
          received.push({ kind: "player", playerId: pid, name: pl?.name ?? pid, pos: pl?.pos ?? "", value: values.players[pid] ?? 0, points: startedPoints(pid, userId, t.season, week) });
        }
        for (const p of t.draft_picks.filter((x) => x.owner_id === rid)) {
          const became = resolvePick(p.season, p.round, p.roster_id);
          const tier = became ? null : tierFor(p.roster_id, p.season);
          const value = became
            ? values.players[became.playerId] ?? 0
            : values.picks.find((x) => x.season === p.season && x.round === p.round && x.slot === tier)?.value ?? 0;
          const fromUserId = ownerOf(newest.season, p.roster_id) ?? ownerOf(t.season, p.roster_id);
          received.push({ kind: "pick", season: p.season, round: p.round, fromUserId, value, became, tier, points: became ? startedPoints(became.playerId, userId, p.season, 1) : 0 });
        }
        const faab = (t.waiver_budget ?? []).filter((b) => b.receiver === rid).reduce((n, b) => n + b.amount, 0);
        if (faab) received.push({ kind: "faab", amount: faab, value: 0, points: 0 });
        received.sort((x, y) => y.value - x.value || (x.kind === "faab" ? 1 : -1));
        return { userId, received, value: received.reduce((s, x) => s + x.value, 0), points: Math.round(received.reduce((s, x) => s + x.points, 0) * 10) / 10 };
      });
      const sorted = [...sides].sort((x, y) => y.value - x.value);
      const gap = sorted.length > 1 ? sorted[0].value - sorted[1].value : 0;
      const close = sorted[0] && gap < 0.1 * Math.max(sorted[0].value, 1);
      return { id: t.transaction_id, season: t.season, week, created: t.created, sides, winnerId: close ? null : sorted[0]?.userId ?? null, valueGap: gap };
    });
  return trades.sort((x, y) => y.created - x.created);
}

/** A manager's trade ledger: value and points received minus given, across every trade. */
export function tradeLedger(trades: Trade[], userId: string) {
  let value = 0, points = 0, count = 0, wins = 0;
  for (const t of trades) {
    const me = t.sides.find((s) => s.userId === userId);
    if (!me) continue;
    count++;
    const others = t.sides.filter((s) => s !== me);
    value += me.value - others.reduce((s, x) => s + x.value, 0);
    points += me.points - others.reduce((s, x) => s + x.points, 0);
    if (t.winnerId === userId) wins++;
  }
  return { count, wins, value, points };
}
