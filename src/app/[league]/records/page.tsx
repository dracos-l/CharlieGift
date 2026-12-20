import type { Metadata } from "next";
import { Suspense } from "react";
import { Tip } from "@/components/tip";
import { Card, CardTitle, PageTitle, Skeleton } from "@/components/ui";
import { dot3, f1, record } from "@/lib/format";
import { loadLeague } from "@/lib/league";
import { careerStandings, champions, singleGameRecords } from "@/lib/stats/records";
import { managerName, teamName } from "@/lib/stats/util";

export const metadata: Metadata = { title: "Record book" };

export default function Page(props: PageProps<"/[league]/records">) {
  return <Suspense fallback={<Skeleton />}><Records {...props} /></Suspense>;
}

async function Records({ params }: PageProps<"/[league]/records">) {
  const { league } = await params;
  const { archive: a, me } = await loadLeague(league);
  const seasons = a.seasons.map((s) => s.season);
  const weeks = a.seasons.reduce((n, s) => n + s.regularWeeks.length, 0);
  const recs = singleGameRecords(a);
  const career = careerStandings(a);
  const champs = champions(a);
  const th = "py-3 font-semibold";
  return (
    <>
      <PageTitle title="Record book" subtitle={`All-time · ${seasons.length} season${seasons.length === 1 ? "" : "s"}, ${seasons.at(-1)}–${seasons[0]} · ${weeks} regular-season weeks`} />

      <section aria-label="Single-game and streak records" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {recs.map((r) => {
          const mine = r.userId === me;
          return (
            <Card key={r.label} className={`flex flex-col gap-1 px-6 py-5 ${mine ? "outline outline-1 outline-accent" : ""}`}>
              <span className="text-sm text-muted">{r.label === "Longest win streak" ? <Tip tip="Consecutive wins, regular season and playoffs. A streak can carry over from one season to the next." align="left">{r.label}</Tip> : r.label}</span>
              <span className="mt-1 text-3xl font-bold">{r.value}</span>
              <span className={`text-sm ${mine ? "font-semibold text-accent" : ""}`}>
                {teamName(a, r.userId, r.season)} · @{managerName(a, r.userId)}
                {r.otherId && <span className="font-normal text-muted"> over @{managerName(a, r.otherId)}</span>}
              </span>
              <span className="text-sm text-muted">{r.detail ?? `${r.season} · week ${r.week}`}</span>
            </Card>
          );
        })}
      </section>

      <Card label="All-time standings" className="px-4 py-4">
        <div className="px-3"><CardTitle sub="Regular season and playoffs. Sorted by titles, then win %.">All-time standings</CardTitle></div>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full border-collapse sm:min-w-[720px]">
            <thead>
              <tr className="border-b border-control text-left text-xs uppercase tracking-[0.6px] text-muted">
                <th className={`${th} pl-3`}>Manager</th>
                <th className={`${th} hidden text-right sm:table-cell`}>Seasons</th>
                <th className={`${th} text-right`}>Titles</th>
                <th className={`${th} hidden text-right sm:table-cell`}><Tip tip="Seasons they made the playoffs, counting finished seasons only.">Playoffs</Tip></th>
                <th className={`${th} text-right`}>W–L</th>
                <th className={`${th} text-right`}>Win %</th>
                <th className={`${th} hidden text-right sm:table-cell`}><Tip tip={"Your record if you'd played every team every week. It strips out the luck of who you happened to face."} align="right">All-play %</Tip></th>
                <th className={`${th} pr-3 text-right`}>Pts/game</th>
              </tr>
            </thead>
            <tbody>
              {career.map((r) => {
                const mine = r.userId === me;
                return (
                  <tr key={r.userId} className={`border-t border-hairline ${mine ? "bg-accent-tint" : ""} ${r.active ? "" : "text-muted"}`}>
                    <td className={`py-3 pl-3 ${mine ? "font-semibold text-accent" : ""}`}>@{managerName(a, r.userId)}{!r.active && <span className="ml-2 text-xs">(former)</span>}</td>
                    <td className="hidden py-3 text-right sm:table-cell">{r.seasons}</td>
                    <td className="py-3 text-right font-semibold">{r.titles}</td>
                    <td className="hidden py-3 text-right sm:table-cell">{r.playoffs}</td>
                    <td className="py-3 text-right">{record(r.wins, r.losses, r.ties)}</td>
                    <td className="py-3 text-right">{dot3(r.winPct)}</td>
                    <td className="hidden py-3 text-right text-muted sm:table-cell">{dot3(r.allPlayPct)}</td>
                    <td className="py-3 pr-3 text-right">{f1(r.pointsPerGame)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card label="Champions" className="px-7 py-5">
        <CardTitle>Champions</CardTitle>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {champs.length === 0 && <p className="text-muted">No champion crowned yet.</p>}
          {champs.map((c) => (
            <div key={c.season} className="flex flex-col gap-1 border-t border-hairline py-3">
              <span className="text-sm text-muted">{c.season}</span>
              <span className={`font-semibold ${c.championId === me ? "text-accent" : ""}`}>@{managerName(a, c.championId)}</span>
              <span className="text-sm text-muted">
                {teamName(a, c.championId, c.season)}
                {c.runnerUpId && c.score ? ` · beat @${managerName(a, c.runnerUpId)} ${f1(c.score[0])}–${f1(c.score[1])}` : ""}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
