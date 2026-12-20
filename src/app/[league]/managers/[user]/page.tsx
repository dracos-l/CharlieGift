import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Tip } from "@/components/tip";
import { Card, CardTitle, Skeleton } from "@/components/ui";
import { f1, int, ordinal, record, signed, signedInt } from "@/lib/format";
import { loadLeague } from "@/lib/league";
import { draftHitRate, highsAndLows, mostStarted, moveSummary, seasonCards } from "@/lib/stats/managers";
import { leagueTrades, tradeLedger } from "@/lib/stats/trades";
import { getDynastyValues, RA_ATTRIBUTION } from "@/lib/values/rosteraudit";
import { getSiteContext } from "@/lib/archive/load";
import { careerStandings } from "@/lib/stats/records";
import { managerName, teamName } from "@/lib/stats/util";

export const metadata: Metadata = { title: "Manager" };

/** Charlie's own profile is prebuilt; other managers build on first visit. */
export async function generateStaticParams() {
  const ctx = await getSiteContext();
  return [{ user: ctx.userId }];
}

export default function Page(props: PageProps<"/[league]/managers/[user]">) {
  return <Suspense fallback={<Skeleton rows={4} />}><Manager {...props} /></Suspense>;
}

async function Manager({ params }: PageProps<"/[league]/managers/[user]">) {
  const { league, user } = await params;
  const [{ archive: a, me }, values] = await Promise.all([loadLeague(league), getDynastyValues()]);
  const m = a.managers[user];
  if (!m) notFound();
  const career = careerStandings(a);
  const row = career.find((r) => r.userId === user);
  const rank = career.findIndex((r) => r.userId === user) + 1;
  const cards = seasonCards(a, user);
  const hl = highsAndLows(a, user);
  const trades = tradeLedger(leagueTrades(a, values), user);
  const moves = moveSummary(a, user);
  const draft = draftHitRate(a, user);
  const loyal = mostStarted(a, user);
  const newest = m.seasons.slice().sort().at(-1)!;
  const first = m.seasons.slice().sort()[0];
  const playoffSeasons = cards.filter((c) => c.complete);

  const kv = (k: string, v: React.ReactNode, tip?: string) => (
    <div key={k} className="flex justify-between gap-4 border-t border-hairline py-3 text-[15px]">
      <span className="text-muted">{tip ? <Tip tip={tip} align="left">{k}</Tip> : k}</span><span className="text-right">{v}</span>
    </div>
  );
  const gameLine = (x: typeof hl.best) => (x ? `${f1(x.r.me)} · ${x.g.season} wk ${x.g.week} vs @${managerName(a, x.r.opp)}` : "–");

  return (
    <>
      <nav aria-label="Managers" className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {career.filter((r) => r.active).map((r) => (
          <Link key={r.userId} href={`/${league}/managers/${r.userId}`} aria-current={r.userId === user ? "page" : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-3 text-sm sm:min-h-9 ${r.userId === user ? "border-accent bg-accent font-semibold text-white" : "border-control bg-surface text-ink-2 hover:border-faint"}`}>
            @{managerName(a, r.userId)}
          </Link>
        ))}
      </nav>

      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className={`text-[32px] font-bold leading-tight tracking-[-0.6px] ${user === me ? "text-accent" : ""}`}>@{m.name}</h1>
          <p className="text-muted">{teamName(a, user, newest)} · in the league since {first}</p>
        </div>
        {row && (
          <dl className="flex flex-wrap gap-8">
            {[
              ["Titles", String(row.titles)],
              ["Playoffs", `${row.playoffs} of ${playoffSeasons.length}`],
              ["Record", record(row.wins, row.losses, row.ties)],
              ["All-time rank", `${ordinal(rank)} of ${career.length}`, "Same order as the Record book: titles first, then win %."],
            ].map(([k, v, tip]) => (
              <div key={k} className="flex flex-col gap-0.5"><dt className="text-xs text-muted">{tip ? <Tip tip={tip} align="right">{k}</Tip> : k}</dt><dd className="text-2xl font-bold">{v}</dd></div>
            ))}
          </dl>
        )}
      </section>

      <Card label="Season by season" className="flex flex-col gap-3 px-7 py-5">
        <CardTitle>Season by season</CardTitle>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((c) => {
            const finish = c.champion ? "Champion" : c.playoffPlace ? ordinal(c.playoffPlace) : ordinal(c.regularRank);
            const note = c.champion ? "Won the title"
              : !c.complete ? (c.madePlayoffs ? "In the playoffs" : "Regular season")
              : c.playoffPlace ? `Finished ${ordinal(c.playoffPlace)} in the playoffs`
              : c.madePlayoffs ? "Made the playoffs" : "Missed the playoffs";
            return (
              <div key={c.season} className={`flex flex-col gap-1 rounded-xl bg-page p-4 ${c.champion ? "outline outline-1 outline-accent" : ""}`}>
                <span className="text-sm text-muted">{c.season}</span>
                <span className={`text-[22px] font-bold ${c.champion ? "text-accent" : ""}`}>{finish}</span>
                <span className="text-sm">{record(c.wins, c.losses, c.ties)} · {ordinal(c.regularRank)} in the regular season</span>
                <span className="text-xs text-muted">{note}</span>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card label="Career highs and lows" className="px-7 py-5">
          <CardTitle>Highs and lows</CardTitle>
          <div className="mt-2">
            {kv("Best week", gameLine(hl.best))}
            {kv("Worst week", gameLine(hl.worst))}
            {kv("Biggest win", hl.bigWin ? `${signed(hl.bigWin.r.me - hl.bigWin.r.them)} vs @${managerName(a, hl.bigWin.r.opp)}` : "–")}
            {kv("Toughest loss", hl.tough ? `${f1(hl.tough.r.me)} and still lost · ${hl.tough.g.season} wk ${hl.tough.g.week}` : "–")}
            {kv("Points left on the bench", `${int(hl.benchTotal)} career · ${f1(hl.benchPerWeek)} a week`, "Best possible lineup from the players he had each week, minus what he actually scored. Regular season only.")}
          </div>
        </Card>
        <Card label="Drafts and trades" className="px-7 py-5">
          <CardTitle>Drafts and trades</CardTitle>
          <div className="mt-2">
            {kv("Trades made", trades.count ? <Link href={`/${league}/trades?manager=${user}`} className="text-accent underline-offset-2 hover:underline">{trades.count} · won {trades.wins} <span aria-hidden>→</span></Link> : "0")}
            {kv("Trade value net", trades.count && values.available ? <>{signedInt(trades.value)} <a href={RA_ATTRIBUTION.url} className="text-xs text-muted underline">RosterAudit</a></> : "–", "Dynasty value of everything he received minus everything he gave, valued today. Used picks count as the player drafted.")}
            {kv("Trade points net", trades.count ? `${signedInt(trades.points)} as starters since` : "–", "Points the players he received scored in his starting lineup after each trade, minus the same for the players he gave up.")}
            {kv("Best pick", draft.best ? `${draft.best.name} · ${draft.best.season} round ${draft.best.round}` : "–", "The pick that most outplayed its draft slot compared with the rest of that draft class at his position.")}
            {kv("Draft hit rate", draft.picks ? `${Math.round((draft.hits / draft.picks) * 100)}% of ${draft.picks} picks became starters` : "–", "Picks who finished that season inside starter range at their position: top 24 QB (superflex), 30 RB, 42 WR or 14 TE in a 12-team league.")}
            {kv("Waiver adds", `${moves.adds} · $${moves.faab} FAAB spent`)}
          </div>
        </Card>
      </div>

      <Card label="Most-started players" className="px-7 py-5">
        <CardTitle sub="Players he's started the most, all time">Ride or die</CardTitle>
        <div className="mt-2">
          {loyal.map((p) => (
            <div key={p.playerId} className="grid grid-cols-[48px_minmax(0,1fr)_110px_110px] items-center gap-3 border-t border-hairline py-3 text-[15px]">
              <span className="text-xs font-semibold text-muted">{p.pos}</span>
              <span className="truncate">{p.name}</span>
              <span className="text-right text-muted">{p.starts} starts</span>
              <span className="text-right font-semibold">{int(p.points)} pts</span>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
