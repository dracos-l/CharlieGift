/** Everything personal about the site lives here. Env vars override these defaults. */
export const siteConfig = {
  /** Sleeper username of the person the site is for. */
  sleeperUsername: process.env.SLEEPER_USERNAME ?? "cndracos",
  /** League opened by default, matched by name (case-insensitive). Falls back to the first in-season league. */
  mainLeagueName: process.env.MAIN_LEAGUE_NAME ?? "Kicker Dominance",
  /** Shown in the header and page titles. */
  siteTitle: process.env.NEXT_PUBLIC_SITE_TITLE ?? "Charlie's Almanac",
  /** Accent colour; must keep 4.5:1 contrast on white. */
  accent: "#0f766e",
} as const;
