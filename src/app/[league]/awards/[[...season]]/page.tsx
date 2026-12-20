import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { SeasonPicker } from "@/components/season-picker";
import { Card, CardTitle, Empty, PageTitle, Skeleton } from "@/components/ui";
import { f1 } from "@/lib/format";
import { loadLeague } from "@/lib/league";
import { seasonAwards } from "@/lib/stats/awards";
import { managerName } from "@/lib/stats/util";

export const metadata: Metadata = { title: "Awards" };

export default function Page(props: PageProps<"/[league]/awards/[[...season]]">) {
  return <Suspense fallback={<Skeleton rows={3} />}><Awards {...props} /></Suspense>;
}

const pickLabel = (p: { season: string; round: number }) => `${p.season} round ${p.round} pick`;

async function Awards({ params }: PageProps<"/[league]/awards/[[...season]]">) {
  const { league, season: seasonParam } = await params;
  const { archive: a, me } = await loadLeague(league);
  const season = seasonParam?.[0] ?? a.seasons.find((s) => s.regularWeeks.length)?.season ?? a.seasons[0].season;
  const info = a.seasons.find((s) => s.season === season);
  if (!info) notFound();
  const { awards, tradeOfYear } = seasonAwards(a, season);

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
                <span className="text-2xl font-bold">{x.stat}</span>
                <span className="text-sm leading-snug text-muted">{x.why}</span>
              </Card>
            );
          })}
        </section>
      )}
      {tradeOfYear && (
        <Card label="Trade of the year" className="flex flex-col gap-4 px-7 py-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <CardTitle>Trade of the year</CardTitle>
            <span className="text-sm text-muted">Week {tradeOfYear.week} · points each side scored as starters for its new team since</span>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            {tradeOfYear.sides.map((s, i) => (
              <div key={s.userId} className="flex flex-col gap-2">
                <span className={`font-semibold ${i === 0 ? "text-accent" : ""}`}>@{managerName(a, s.userId)} got</span>
                <span>{[...s.players, ...s.picks.map(pickLabel)].join(", ") || "Nothing"}</span>
                <span className={`text-[32px] font-bold ${i === 0 ? "text-accent" : ""}`}>+{f1(s.points)}</span>
              </div>
            ))}
          </div>
          {(() => {
            const total = tradeOfYear.sides.reduce((x, s) => x + s.points, 0);
            const share = total ? (tradeOfYear.sides[0].points / total) * 100 : 50;
            return <div className="h-1.5 overflow-hidden rounded-full bg-[#c4cad3]"><div className="h-full bg-accent" style={{ width: `${share}%` }} /></div>;
          })()}
          <p className="text-sm text-muted">Draft picks count as zero until they become players.</p>
        </Card>
      )}
    </>
  );
}
