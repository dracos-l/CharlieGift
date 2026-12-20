/**
 * Shapes of the Sleeper API responses we use (https://docs.sleeper.com).
 * Only the fields the site reads are typed; Sleeper returns more.
 */

export type NflState = {
  week: number;
  season: string;
  season_type: "pre" | "regular" | "post" | "off";
  league_season: string;
  display_week: number;
};

export type User = {
  user_id: string;
  username: string;
  display_name: string;
  avatar: string | null;
};

export type LeagueStatus = "pre_draft" | "drafting" | "in_season" | "post_season" | "complete";

export type League = {
  league_id: string;
  previous_league_id: string | null;
  name: string;
  season: string;
  status: LeagueStatus;
  total_rosters: number;
  roster_positions: string[];
  avatar: string | null;
  draft_id: string | null;
  settings: {
    playoff_week_start?: number;
    playoff_teams?: number;
    last_scored_leg?: number;
    leg?: number;
    [key: string]: number | undefined;
  };
  scoring_settings: Record<string, number>;
};

export type LeagueUser = User & {
  metadata?: { team_name?: string } | null;
  is_owner?: boolean;
};

export type Roster = {
  roster_id: number;
  owner_id: string | null;
  co_owners?: string[] | null;
  players: string[] | null;
  starters: string[] | null;
  reserve: string[] | null;
  taxi: string[] | null;
  settings: {
    wins: number;
    losses: number;
    ties: number;
    fpts: number;
    fpts_decimal?: number;
    fpts_against?: number;
    fpts_against_decimal?: number;
    waiver_budget_used?: number;
    [key: string]: number | undefined;
  };
};

export type Matchup = {
  roster_id: number;
  /** Teams sharing a matchup_id played each other. Null on bye/consolation weeks. */
  matchup_id: number | null;
  points: number;
  custom_points?: number | null;
  starters: string[];
  starters_points?: number[];
  players: string[];
  players_points: Record<string, number>;
};

/** A row of winners_bracket / losers_bracket. */
export type BracketMatch = {
  r: number; // round
  m: number; // match id
  t1: number | null; // roster ids
  t2: number | null;
  w: number | null; // winner roster id
  l: number | null; // loser roster id
  p?: number; // placement this match decides, when present (1 = championship)
  t1_from?: { w?: number; l?: number } | null;
  t2_from?: { w?: number; l?: number } | null;
};

export type Transaction = {
  transaction_id: string;
  type: "trade" | "waiver" | "free_agent" | "commissioner";
  status: "complete" | "failed" | string;
  week?: number;
  leg: number;
  created: number;
  status_updated: number;
  roster_ids: number[];
  adds: Record<string, number> | null; // player_id -> roster_id
  drops: Record<string, number> | null;
  draft_picks: TradedPick[];
  waiver_budget: { sender: number; receiver: number; amount: number }[];
  settings?: { waiver_bid?: number } | null;
};

export type TradedPick = {
  season: string;
  round: number;
  roster_id: number; // original owner
  previous_owner_id: number;
  owner_id: number; // current owner
};

export type Draft = {
  draft_id: string;
  season: string;
  type: string;
  status: string;
  settings: { rounds: number; teams: number; [key: string]: number };
  /** Draft slot -> original roster id. Only on GET /draft/<id>. */
  slot_to_roster_id?: Record<string, number> | null;
};

export type DraftPick = {
  round: number;
  pick_no: number;
  draft_slot: number;
  player_id: string;
  picked_by: string; // user_id
  roster_id: number | null;
  metadata: { first_name?: string; last_name?: string; position?: string; team?: string };
};

/** One entry of GET /players/nfl (the ~5 MB file). */
export type RawPlayer = {
  player_id: string;
  first_name: string | null;
  last_name: string | null;
  full_name?: string | null;
  position: string | null;
  team: string | null;
  fantasy_positions?: string[] | null;
};

/** What we keep from the players file. */
export type Player = { name: string; pos: string; team: string | null; positions: string[] };
