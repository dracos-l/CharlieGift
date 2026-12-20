import type { Archive, Game } from "@/lib/archive/types";

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const mean = (xs: number[]) => (xs.length ? sum(xs) / xs.length : 0);
export const sd = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};

export type Result = "W" | "L" | "T";
export const resultFor = (g: Game, userId: string): { me: number; them: number; opp: string; r: Result } | null => {
  if (g.a.userId === userId) return { me: g.a.points, them: g.b.points, opp: g.b.userId, r: g.a.points > g.b.points ? "W" : g.a.points < g.b.points ? "L" : "T" };
  if (g.b.userId === userId) return { me: g.b.points, them: g.a.points, opp: g.a.userId, r: g.b.points > g.a.points ? "W" : g.b.points < g.a.points ? "L" : "T" };
  return null;
};

export const teamName = (a: Archive, userId: string, season: string) =>
  a.managers[userId]?.teamNames[season] ?? a.managers[userId]?.name ?? "Unknown";
export const managerName = (a: Archive, userId: string) => a.managers[userId]?.name ?? "Former manager";
