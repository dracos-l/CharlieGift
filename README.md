# Charlie's Almanac

A holiday-gift website for Charlie's Sleeper fantasy leagues: power rankings, an all-time record book,
head-to-head rivalries, manager profiles and season awards. Live scores stay in the Sleeper app; this site
answers the questions Sleeper doesn't.

Built with Next.js 16 (App Router, Cache Components), Tailwind CSS 4 and the free, read-only
[Sleeper API](https://docs.sleeper.com). Deployed on Vercel.

## Pages

| Route | What it shows |
| --- | --- |
| `/` | Redirects to the home league's Rankings |
| `/[league]/rankings/[season?]` | Power rankings, luck chart, weekly scoring ranges |
| `/[league]/records` | Single-game records, all-time standings, champions |
| `/[league]/rivalries` | Nemesis, favourite opponent, head-to-head grid |
| `/[league]/managers/[user]` | Career profile for any manager |
| `/[league]/awards/[season?]` | Nine computed awards and the trade of the year |

## Changing who it's for

Edit `src/site.config.ts` (or set the matching environment variables in Vercel):

- `sleeperUsername` / `SLEEPER_USERNAME`
- `mainLeagueName` / `MAIN_LEAGUE_NAME`: the league `/` opens, matched by name
- `siteTitle` / `NEXT_PUBLIC_SITE_TITLE`

## Development

```bash
npm install
npm run dev            # live Sleeper data
npm run dev:fixtures   # offline, from the saved snapshot in fixtures/
npm test               # stats tests against the snapshot
npm run snapshot       # refresh fixtures/ (needs internet)
```

The **Snapshot Sleeper data** GitHub Action can also refresh `fixtures/`: run it from the Actions tab.

## How the numbers work

- **All-play record:** each week, a win against every team you outscored.
- **Luck:** actual wins minus the wins your all-play rate predicts.
- **Power:** 50% all-play win rate + 30% points per week (scaled across the league) + 20% all-play over the last 3 weeks.
- **Bench points:** best possible lineup from the players you had, minus what you scored.
- **Draft steal:** where a player was drafted among his position in that draft class versus where he finished.
- **Trade net points:** points the players you received scored as your starters after the trade, minus the same for what you gave up.

Finished seasons are cached for a year (they never change); the current season refreshes every 15 minutes, and
Sleeper's 5 MB players file at most once a day, as Sleeper asks.
