import type { Player } from "@/lib/sleeper/types";

const ELIGIBLE: Record<string, string[]> = {
  QB: ["QB"], RB: ["RB"], WR: ["WR"], TE: ["TE"], K: ["K"], DEF: ["DEF"],
  FLEX: ["RB", "WR", "TE"], WRRB_FLEX: ["RB", "WR"], REC_FLEX: ["WR", "TE"],
  SUPER_FLEX: ["QB", "RB", "WR", "TE"], IDP_FLEX: ["DL", "LB", "DB"], DL: ["DL"], LB: ["LB"], DB: ["DB"],
};
const NON_STARTING = new Set(["BN", "IR", "TAXI"]);

/**
 * Best possible score from the players a team had that week. Fills fixed slots first,
 * then flex slots from most to least restrictive, each with the best eligible player left.
 */
export function optimalPoints(
  rosterPositions: string[],
  players: string[],
  points: Record<string, number>,
  lookup: Record<string, Player>,
): number {
  const slots = rosterPositions.filter((s) => !NON_STARTING.has(s));
  const order = [...slots].sort((x, y) => (ELIGIBLE[x]?.length ?? 9) - (ELIGIBLE[y]?.length ?? 9));
  const pool = players
    .map((id) => ({ id, pts: points[id] ?? 0, pos: lookup[id]?.positions?.length ? lookup[id].positions : [lookup[id]?.pos ?? ""] }))
    .sort((x, y) => y.pts - x.pts);
  const used = new Set<string>();
  let total = 0;
  for (const slot of order) {
    const ok = ELIGIBLE[slot] ?? [slot];
    const pick = pool.find((p) => !used.has(p.id) && p.pos.some((q) => ok.includes(q)));
    if (pick) { used.add(pick.id); total += pick.pts; }
  }
  return Math.round(total * 100) / 100;
}
