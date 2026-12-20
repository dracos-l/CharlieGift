// Saves a Sleeper user's league history as JSON fixtures for offline tests.
// Usage: node scripts/snapshot.mjs [username] [league name]
import { mkdir, writeFile } from "node:fs/promises";

const BASE = "https://api.sleeper.app/v1";
const username = process.argv[2] ?? "cndracos";
const leagueName = (process.argv[3] ?? "Kicker Dominance").toLowerCase();
const OUT = "fixtures";

async function get(path) {
  for (let i = 0; i < 3; i++) {
    const res = await fetch(BASE + path);
    if (res.ok) return res.json();
    if (res.status === 429 || res.status >= 500) { await new Promise((r) => setTimeout(r, 1000 * (i + 1))); continue; }
    throw new Error(`${res.status} ${path}`);
  }
  throw new Error(`gave up on ${path}`);
}
const save = async (file, data) => {
  await mkdir(file.split("/").slice(0, -1).join("/"), { recursive: true });
  await writeFile(file, JSON.stringify(data, null, 1));
};

const state = await get("/state/nfl");
const user = await get(`/user/${username}`);
if (!user) throw new Error(`no Sleeper user ${username}`);
const leagues = await get(`/user/${user.user_id}/leagues/nfl/${state.league_season}`);
await save(`${OUT}/state.json`, state);
await save(`${OUT}/user.json`, user);
await save(`${OUT}/leagues.json`, leagues);

const main = leagues.find((l) => l.name.toLowerCase().includes(leagueName)) ?? leagues[0];
console.log(`user ${user.user_id}, ${leagues.length} leagues, main: ${main?.name} (${main?.league_id})`);

const playerIds = new Set();
let id = main?.league_id;
const seasons = [];
for (let n = 0; id && n < 10; n++) {
  const league = await get(`/league/${id}`);
  const dir = `${OUT}/history/${league.season}`;
  const [users, rosters, winners, losers, traded, drafts] = await Promise.all([
    get(`/league/${id}/users`), get(`/league/${id}/rosters`),
    get(`/league/${id}/winners_bracket`).catch(() => []), get(`/league/${id}/losers_bracket`).catch(() => []),
    get(`/league/${id}/traded_picks`), get(`/league/${id}/drafts`),
  ]);
  const matchups = {}, transactions = {};
  for (let week = 1; week <= 18; week++) {
    const [m, t] = await Promise.all([get(`/league/${id}/matchups/${week}`), get(`/league/${id}/transactions/${week}`)]);
    if (m?.length) { matchups[week] = m; m.forEach((r) => (r.players ?? []).forEach((p) => playerIds.add(p))); }
    if (t?.length) transactions[week] = t;
  }
  // The league's draft list omits slot_to_roster_id; the draft detail has it.
  for (let i = 0; i < (drafts ?? []).length; i++) drafts[i] = { ...drafts[i], ...(await get(`/draft/${drafts[i].draft_id}`)) };
  const picks = {};
  for (const d of drafts ?? []) {
    picks[d.draft_id] = await get(`/draft/${d.draft_id}/picks`);
    picks[d.draft_id].forEach((p) => playerIds.add(p.player_id));
  }
  rosters.forEach((r) => (r.players ?? []).forEach((p) => playerIds.add(p)));
  await save(`${dir}/league.json`, league);
  await save(`${dir}/users.json`, users);
  await save(`${dir}/rosters.json`, rosters);
  await save(`${dir}/matchups.json`, matchups);
  await save(`${dir}/winners_bracket.json`, winners);
  await save(`${dir}/losers_bracket.json`, losers);
  await save(`${dir}/transactions.json`, transactions);
  await save(`${dir}/traded_picks.json`, traded);
  await save(`${dir}/drafts.json`, drafts);
  await save(`${dir}/draft_picks.json`, picks);
  seasons.push({ season: league.season, league_id: id, weeks: Object.keys(matchups).length, status: league.status });
  console.log(`  ${league.season}: ${Object.keys(matchups).length} weeks, ${rosters.length} teams`);
  id = league.previous_league_id && league.previous_league_id !== "0" ? league.previous_league_id : null;
}
await save(`${OUT}/history/index.json`, seasons);

// Slim player map for only the players this league has used.
const all = await get("/players/nfl");
const slim = {};
for (const pid of playerIds) {
  const p = all[pid];
  slim[pid] = p
    ? { name: p.full_name ?? [p.first_name, p.last_name].filter(Boolean).join(" ") ?? pid, pos: p.position ?? "", team: p.team ?? null, positions: p.fantasy_positions ?? [] }
    : { name: pid, pos: "DEF", team: pid, positions: ["DEF"] }; // team defenses use the team code as id
}
await save(`${OUT}/players.json`, slim);
console.log(`players: ${Object.keys(slim).length}`);

// Dynasty trade values from RosterAudit (free, keyless; attribution required wherever values are shown).
const UA = { "user-agent": "CharliesAlmanac/1.0 (+https://github.com/dracos-l/CharlieGift)" };
for (const [name, url] of [
  ["values", "https://rosteraudit.com/wp-json/ra/v1/rankings/values?format_key=sf_ppr"],
  ["picks", "https://rosteraudit.com/wp-json/ra/v1/picks"],
]) {
  const res = await fetch(url, { headers: UA });
  console.log(`rosteraudit ${name}: ${res.status}`);
  if (res.ok) await save(`${OUT}/values/${name}.json`, await res.json());
}
