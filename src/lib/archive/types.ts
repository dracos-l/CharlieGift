import type { BracketMatch, Draft, DraftPick, League, LeagueUser, Matchup, Player, Roster, TradedPick, Transaction } from "@/lib/sleeper/types";

/** Everything Sleeper returns for one season of one league. Same shape live and in fixtures. */
export type RawSeason = {
  league: League;
  users: LeagueUser[];
  rosters: Roster[];
  matchups: Record<string, Matchup[]>; // by week
  winners: BracketMatch[];
  losers: BracketMatch[];
  transactions: Record<string, Transaction[]>; // by week
  tradedPicks: TradedPick[];
  drafts: Draft[];
  draftPicks: Record<string, DraftPick[]>; // by draft id
};

export type Manager = {
  userId: string;
  name: string; // Sleeper display name
  avatar: string | null;
  /** Team name per season, falling back to the manager name. */
  teamNames: Record<string, string>;
  seasons: string[];
};

export type TeamWeek = {
  season: string;
  week: number;
  userId: string;
  rosterId: number;
  points: number;
  starters: string[];
  startersPoints: number[];
  players: string[];
  playersPoints: Record<string, number>;
};

export type Game = {
  season: string;
  week: number;
  kind: "regular" | "playoff";
  /** Playoff placement this game decided (1 = championship), from the winners bracket. */
  placement?: number;
  a: { userId: string; points: number };
  b: { userId: string; points: number };
};

export type SeasonFinish = {
  season: string;
  userId: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  regularRank: number;
  madePlayoffs: boolean;
  /** Final playoff place (1 = champion) when decided. */
  playoffPlace: number | null;
};

export type SeasonInfo = {
  season: string;
  leagueId: string;
  name: string;
  status: League["status"];
  teams: number;
  playoffWeekStart: number;
  playoffTeams: number;
  rosterPositions: string[];
  /** Regular-season weeks with final scores. */
  regularWeeks: number[];
  complete: boolean;
  championId: string | null;
  runnerUpId: string | null;
  /** roster_id -> user_id for this season. */
  rosterOwner: Record<number, string>;
};

export type Archive = {
  leagueId: string; // the newest season's league id
  name: string;
  seasons: SeasonInfo[]; // newest first
  managers: Record<string, Manager>;
  weeks: TeamWeek[];
  games: Game[];
  finishes: SeasonFinish[];
  transactions: (Transaction & { season: string })[];
  draftPicks: (DraftPick & { season: string })[];
  drafts: (Draft & { season: string })[];
  tradedPicks: TradedPick[];
  players: Record<string, Player>;
};
