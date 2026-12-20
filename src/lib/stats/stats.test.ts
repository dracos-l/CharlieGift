import { describe, expect, it } from "vitest";
import { loadFixtureArchive } from "@/lib/archive/fixtures";
import { seasonAwards } from "./awards";
import { benchPoints, draftHitRate, highsAndLows, mostStarted, regularWeeks } from "./managers";
import { leagueTrades, tradeLedger } from "./trades";
import { parseValues } from "@/lib/values/rosteraudit";
import { readFileSync } from "node:fs";
import { careerStandings, champions, headToHead, rivalryHighlights, singleGameRecords } from "./records";
import { powerRankings } from "./strength";

const { archive: a, user } = loadFixtureArchive();
const me = user.user_id;

describe("power rankings", () => {
  const { rows, asOfWeek } = powerRankings(a, "2026");
  it("ranks all 12 teams after week 14", () => {
    expect(asOfWeek).toBe(14);
    expect(rows).toHaveLength(12);
  });
  it("all-play wins + losses = weeks × 11 (ties aside)", () => {
    for (const r of rows) expect(r.allPlayWins + r.allPlayLosses).toBeLessThanOrEqual(14 * 11);
    const total = rows.reduce((s, r) => s + r.allPlayWins + r.allPlayLosses, 0);
    expect(total).toBeGreaterThan(14 * 11 * 12 - 20);
  });
  it("luck sums to about zero", () => {
    expect(Math.abs(rows.reduce((s, r) => s + r.luck, 0))).toBeLessThan(0.01);
  });
  it("movement sums to zero", () => {
    expect(rows.reduce((s, r) => s + r.movement, 0)).toBe(0);
  });
});

describe("all-time", () => {
  it("has one champion per finished season", () => {
    expect(champions(a).map((c) => c.season)).toEqual(["2025", "2024", "2023"]);
  });
  it("head-to-head mirrors", () => {
    const h = headToHead(a);
    for (const [x, row] of Object.entries(h)) for (const [y, r] of Object.entries(row)) {
      expect(h[y][x].wins).toBe(r.losses);
    }
  });
  it("career games add up to twice the game count", () => {
    const rows = careerStandings(a);
    expect(rows.reduce((s, r) => s + r.wins + r.losses + r.ties, 0)).toBe(a.games.length * 2);
  });
  it("records exist and the narrowest win is positive", () => {
    const r = singleGameRecords(a);
    expect(r.map((x) => x.label)).toContain("Highest score");
    expect(Number(r.find((x) => x.label === "Narrowest win")!.value)).toBeGreaterThan(0);
  });
  it("rivalry highlights for Charlie", () => {
    const { nemesis, favourite } = rivalryHighlights(a, me);
    expect(nemesis && favourite).toBeTruthy();
  });
});

describe("managers and awards", () => {
  it("bench points are never negative", () => {
    for (const tw of regularWeeks(a)) expect(benchPoints(a, tw)).toBeGreaterThanOrEqual(0);
  });
  it("Charlie's profile pieces compute", () => {
    expect(highsAndLows(a, me).best).toBeTruthy();
    expect(mostStarted(a, me).length).toBeGreaterThan(0);
    expect(draftHitRate(a, me).picks).toBeGreaterThan(0);
  });
  it("every season has awards", () => {
    for (const s of a.seasons) expect(seasonAwards(a, s.season).awards.length).toBeGreaterThanOrEqual(8);
  });
});

describe("trades", () => {
  const values = parseValues(JSON.parse(readFileSync("fixtures/values/values.json", "utf8")), JSON.parse(readFileSync("fixtures/values/picks.json", "utf8")));
  const trades = leagueTrades(a, values);
  it("loads values", () => expect(values.available).toBe(true));
  it("finds every completed trade, newest first", () => {
    const n = a.transactions.filter((t) => t.type === "trade").length;
    expect(trades).toHaveLength(n);
    for (let i = 1; i < trades.length; i++) expect(trades[i - 1].created).toBeGreaterThanOrEqual(trades[i].created);
  });
  it("every side belongs to a manager and has at least one asset across the trade", () => {
    for (const t of trades) {
      expect(t.sides.every((s) => s.userId)).toBe(true);
      expect(t.sides.reduce((n, s) => n + s.received.length, 0)).toBeGreaterThan(0);
    }
  });
  it("resolves traded 2024–2026 picks to the players drafted", () => {
    const picks = trades.flatMap((t) => t.sides.flatMap((s) => s.received)).filter((x) => x.kind === "pick" && Number(x.season) <= 2026);
    expect(picks.length).toBeGreaterThan(0);
    const resolved = picks.filter((x) => x.kind === "pick" && x.became);
    expect(resolved.length / picks.length).toBeGreaterThan(0.9);
  });
  it("prices future picks", () => {
    const future = trades.flatMap((t) => t.sides.flatMap((s) => s.received)).filter((x) => x.kind === "pick" && Number(x.season) >= 2027);
    expect(future.every((x) => x.value > 0)).toBe(true);
  });
  it("two-team ledgers net to zero across the league", () => {
    const two = trades.filter((t) => t.sides.length === 2);
    const ids = Object.keys(a.managers);
    expect(Math.abs(ids.reduce((s, id) => s + tradeLedger(two, id).value, 0))).toBeLessThan(1);
  });
  it("trade of the year uses values", () => {
    expect(seasonAwards(a, "2026", trades).tradeOfYear?.valueGap).toBeGreaterThan(0);
  });
});
