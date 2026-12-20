// Test-only: load the saved Sleeper snapshot from fixtures/.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { NflState, Player, User } from "@/lib/sleeper/types";
import { buildArchive } from "./build";
import type { RawSeason } from "./types";

const dir = join(process.cwd(), "fixtures");
const read = <T,>(...p: string[]) => JSON.parse(readFileSync(join(dir, ...p), "utf8")) as T;

export function loadFixtureArchive() {
  const state = read<NflState>("state.json");
  const user = read<User>("user.json");
  const index = read<{ season: string }[]>("history", "index.json");
  const raw: RawSeason[] = index.map(({ season }) => ({
    league: read("history", season, "league.json"),
    users: read("history", season, "users.json"),
    rosters: read("history", season, "rosters.json"),
    matchups: read("history", season, "matchups.json"),
    winners: read("history", season, "winners_bracket.json"),
    losers: read("history", season, "losers_bracket.json"),
    transactions: read("history", season, "transactions.json"),
    tradedPicks: read("history", season, "traded_picks.json"),
    drafts: read("history", season, "drafts.json"),
    draftPicks: read("history", season, "draft_picks.json"),
  }));
  const players = read<Record<string, Player>>("players.json");
  return { state, user, archive: buildArchive(raw, players, { currentSeason: state.season, currentWeek: state.week }) };
}
