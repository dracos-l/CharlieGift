import { describe, expect, it } from "vitest";
import { loadFixtureArchive } from "./fixtures";

const { archive, user } = loadFixtureArchive();

describe("buildArchive on Kicker Dominance", () => {
  it("has four seasons, newest first", () => {
    expect(archive.seasons.map((s) => s.season)).toEqual(["2026", "2025", "2024", "2023"]);
  });
  it("counts 6 regular-season games a week for 12 teams", () => {
    for (const s of archive.seasons) {
      const n = archive.games.filter((g) => g.season === s.season && g.kind === "regular").length;
      expect(n).toBe(s.regularWeeks.length * (s.teams / 2));
    }
  });
  it("only scores 14 regular-season weeks", () => {
    expect(archive.seasons.every((s) => s.regularWeeks.length === 14)).toBe(true);
  });
  it("finds a champion for every finished season and none for 2026 yet", () => {
    for (const s of archive.seasons) expect(s.championId != null).toBe(s.season !== "2026");
  });
  it("finishes wins and losses match Sleeper's roster records for completed seasons", async () => {
    const { readFileSync } = await import("node:fs");
    for (const s of archive.seasons) {
      const rosters = JSON.parse(readFileSync(`fixtures/history/${s.season}/rosters.json`, "utf8"));
      for (const r of rosters) {
        const f = archive.finishes.find((x) => x.season === s.season && x.userId === r.owner_id)!;
        if (s.season !== "2026") expect([f.wins, f.losses]).toEqual([r.settings.wins, r.settings.losses]);
      }
    }
  });
  it("knows Charlie", () => {
    expect(archive.managers[user.user_id]?.name).toBe("cndracos");
  });
});
