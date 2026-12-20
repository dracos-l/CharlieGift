// Local development only: answer Sleeper API paths from the saved snapshot in fixtures/.
// Turned on with SLEEPER_FIXTURES=1; never used on Vercel.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.cwd(), "fixtures");
const read = (...p: string[]) => {
  const f = join(dir, ...p);
  return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null;
};

export function fixtureResponse(path: string): unknown {
  const index: { season: string; league_id: string }[] = read("history", "index.json") ?? [];
  const seasonOf = (id: string) => index.find((s) => s.league_id === id)?.season;
  let m: RegExpMatchArray | null;
  if (path === "/state/nfl") return read("state.json");
  if ((m = path.match(/^\/user\/[^/]+\/leagues\/nfl\/\d+$/))) return read("leagues.json");
  if ((m = path.match(/^\/user\/([^/]+)$/))) return read("user.json");
  if (path === "/players/nfl") {
    const slim = read("players.json") ?? {};
    return Object.fromEntries(Object.entries(slim).map(([id, p]) => {
      const q = p as { name: string; pos: string; team: string | null; positions: string[] };
      return [id, { player_id: id, full_name: q.name, first_name: null, last_name: null, position: q.pos, team: q.team, fantasy_positions: q.positions }];
    }));
  }
  if ((m = path.match(/^\/draft\/(\d+)$/))) {
    for (const s of index) {
      const d = (read("history", s.season, "drafts.json") ?? []).find((x: { draft_id: string }) => x.draft_id === m![1]);
      if (d) return d;
    }
    return null;
  }
  if ((m = path.match(/^\/draft\/(\d+)\/picks$/))) {
    for (const s of index) {
      const picks = read("history", s.season, "draft_picks.json");
      if (picks?.[m[1]]) return picks[m[1]];
    }
    return [];
  }
  if ((m = path.match(/^\/league\/(\d+)(\/.*)?$/))) {
    const season = seasonOf(m[1]);
    if (!season) return null;
    const rest = m[2] ?? "";
    const file: Record<string, string> = {
      "": "league.json", "/users": "users.json", "/rosters": "rosters.json", "/winners_bracket": "winners_bracket.json",
      "/losers_bracket": "losers_bracket.json", "/traded_picks": "traded_picks.json", "/drafts": "drafts.json",
    };
    if (rest in file) return read("history", season, file[rest]);
    const wk = rest.match(/^\/(matchups|transactions)\/(\d+)$/);
    if (wk) return (read("history", season, `${wk[1]}.json`) ?? {})[wk[2]] ?? [];
  }
  return null;
}
