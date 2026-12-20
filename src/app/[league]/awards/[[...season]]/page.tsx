import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Tip } from "@/components/tip";
import { SeasonPicker } from "@/components/season-picker";
import { Card, Empty, PageTitle, Skeleton } from "@/components/ui";
import { loadLeague } from "@/lib/league";
import { seasonAwards } from "@/lib/stats/awards";
import { leagueTrades } from "@/lib/stats/trades";
import { getDynastyValues } from "@/lib/values/rosteraudit";
import { TradeCard } from "@/components/trade-card";
import { managerName } from "@/lib/stats/util";

export const metadata: Metadata = { title: "Awards" };

/** The current-season view is prebuilt; other seasons build on first visit. */
export async function generateStaticParams() {
  return [{ season: [] as string[] }];
}

export default function Page(props: PageProps<"/[league]/awards/[[...season]]">) {
  return <Suspense fallback={<Skeleton rows={3} />}><Awards {...props} /></Suspense>;
}

async function Awards({ params }: PageProps<"/[league]/awards/[[...season]]">) {
  const { league, season: seasonParam } = await params;
  const [{ archive: a, me }, values] = await Promise.all([loadLeague(league), getDynastyValues()]);
  const season = seasonParam?.[0] ?? a.seasons.find((s) => s.regularWeeks.length)?.season ?? a.seasons[0].season;
  const info = a.seasons.find((s) => s.season === season);
  if (!info) notFound();
  const { awards, tradeOfYear } = seasonAwards(a, season, leagueTrades(a, values));

  return (
    <>
      <PageTitle
        title={`${season} awards`}
        subtitle={`Worked out from the season’s scores, lineups and moves · ${info.complete ? "final" : "so far, final after the championship"}`}
        right={<SeasonPicker seasons={a.seasons.map((s) => s.season)} current={season} hrefFor={(s) => `/${league}/awards/${s}`} />}
      />
      {!awards.length ? <Empty>No games scored yet in {season}.</Empty> : (
        <section aria-label="Awards" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {awards.map((x) => {
            const mine = x.userId === me;
            return (
              <Card key={x.key} className={`flex flex-col gap-1.5 px-6 py-5 ${mine ? "outline outline-1 outline-accent" : ""}`}>
                <span className="text-xs font-semibold uppercase tracking-[0.6px] text-muted">{x.title}</span>
                <span className={`text-lg font-bold ${mine ? "text-accent" : ""}`}>@{managerName(a, x.userId)}</span>
                <span className="text-2xl font-bold">{x.key === "boom" || x.key === "steady" ? <Tip tip="Standard deviation of weekly scores: how far a typical week lands from this team's average." align="left">{x.stat}</Tip> : x.stat}</span>
                <span className="text-sm leading-snug text-muted">{x.why}</span>
              </Card>
            );
          })}
        </section>
      )}
      {tradeOfYear && (
        <section aria-label="Trade of the year" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold">Trade of the year</h2>
            <a href={`/${league}/trades`} className="text-sm font-medium text-accent">Every trade →</a>
          </div>
          <TradeCard trade={tradeOfYear} a={a} me={me} league={league} />
        </section>
      )}
    </>
  );
}
