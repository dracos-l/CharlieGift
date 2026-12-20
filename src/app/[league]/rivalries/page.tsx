import type { Metadata } from "next";
import { Suspense } from "react";
import { Tip } from "@/components/tip";
import { Card, PageTitle, Skeleton } from "@/components/ui";
import { f1, record, signed } from "@/lib/format";
import { loadLeague } from "@/lib/league";
import { careerStandings, headToHead, rivalryHighlights } from "@/lib/stats/records";
import { managerName } from "@/lib/stats/util";

export const metadata: Metadata = { title: "Rivalries" };

export default function Page(props: PageProps<"/[league]/rivalries">) {
  return <Suspense fallback={<Skeleton rows={2} />}><Rivalries {...props} /></Suspense>;
}

async function Rivalries({ params }: PageProps<"/[league]/rivalries">) {
  const { league } = await params;
  const { archive: a, me } = await loadLeague(league);
  const h = headToHead(a);
  const { nemesis, favourite, closest } = rivalryHighlights(a, me);
  // Active managers first (by career win %), Charlie at the top.
  const order = careerStandings(a).filter((r) => r.active).map((r) => r.userId).sort((x, y) => (x === me ? -1 : y === me ? 1 : 0));
  const n = order.length;

  return (
    <>
      <PageTitle title="Rivalries" subtitle="All-time head-to-head, regular season and playoffs · read across a row" />
      <section aria-label="Rivalry highlights" className="grid gap-4 md:grid-cols-3">
        <Card className="flex flex-col gap-1 px-6 py-5">
          <span className="text-sm text-muted"><Tip tip="The opponent Charlie has the worst all-time record against, with at least 3 games played." align="left">Nemesis</Tip></span>
          {nemesis ? <><span className="mt-1 text-xl font-bold">@{managerName(a, nemesis.opp)}</span><span>{record(nemesis.wins, nemesis.losses, nemesis.ties)} against them, {signed((nemesis.pointsFor - nemesis.pointsAgainst) / nemesis.games)} points a game</span></> : <span className="text-muted">Not enough games yet</span>}
        </Card>
        <Card className="flex flex-col gap-1 px-6 py-5">
          <span className="text-sm text-muted"><Tip tip="The opponent Charlie has the best all-time record against, with at least 3 games played." align="left">Favourite opponent</Tip></span>
          {favourite ? <><span className="mt-1 text-xl font-bold">@{managerName(a, favourite.opp)}</span><span>{record(favourite.wins, favourite.losses, favourite.ties)}, by {f1((favourite.pointsFor - favourite.pointsAgainst) / favourite.games)} a game</span></> : <span className="text-muted">Not enough games yet</span>}
        </Card>
        <Card className="flex flex-col gap-1 px-6 py-5">
          <span className="text-sm text-muted"><Tip tip="Any two managers with an even record (3+ games) and the smallest gap in total points between them." align="left">Closest series in the league</Tip></span>
          {closest ? <><span className="mt-1 text-xl font-bold">@{managerName(a, closest.a)} vs @{managerName(a, closest.b)}</span><span>{closest.wins}–{closest.wins}, {f1(closest.gap)} points apart in total</span></> : <span className="text-muted">No even series yet</span>}
        </Card>
      </section>

      <Card label="Head-to-head grid" className="flex flex-col gap-4 px-7 py-6">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-separate border-spacing-1 text-sm">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 w-32 bg-surface" />
                {order.map((id) => (
                  <th key={id} scope="col" className={`h-32 px-1 text-center align-bottom text-xs font-medium ${id === me ? "font-semibold text-accent" : "text-muted"}`}>
                    <span className="inline-block max-h-32 rotate-180 overflow-hidden text-left whitespace-nowrap [writing-mode:vertical-rl]">{managerName(a, id)}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {order.map((row) => (
                <tr key={row}>
                  <th scope="row" title={`@${managerName(a, row)}`} className={`sticky left-0 z-10 max-w-32 truncate bg-surface pr-2 text-left font-normal sm:max-w-none ${row === me ? "font-semibold text-accent" : ""}`}>@{managerName(a, row)}</th>
                  {order.map((col) => {
                    if (row === col) return <td key={col} />;
                    const r = h[row]?.[col];
                    const games = r ? r.wins + r.losses + r.ties : 0;
                    const d = games ? (r!.wins - r!.losses) / games : 0;
                    const alpha = Math.min(0.5, 0.12 + Math.abs(d) * 0.5);
                    const bg = !games ? "transparent" : d > 0 ? `rgba(13,148,136,${alpha})` : d < 0 ? `rgba(234,88,12,${alpha})` : "#eef0f3";
                    return (
                      <td key={col} className={`h-10 rounded-md text-center font-semibold ${row === me ? "shadow-[inset_0_0_0_1px_rgba(16,24,40,0.25)]" : ""}`} style={{ background: bg }}
                        title={games ? `@${managerName(a, row)} vs @${managerName(a, col)}: ${record(r!.wins, r!.losses, r!.ties)}` : "Never played"}>
                        {games ? record(r!.wins, r!.losses, r!.ties) : <span className="text-faint">–</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap gap-5 text-sm text-muted">
          <span className="flex items-center gap-2"><span className="size-3.5 rounded bg-[rgba(13,148,136,0.45)]" />Row leads the series</span>
          <span className="flex items-center gap-2"><span className="size-3.5 rounded bg-[rgba(234,88,12,0.45)]" />Row trails</span>
          <span className="flex items-center gap-2"><span className="size-3.5 rounded bg-hairline" />Even</span>
          <span>Deeper colour = more lopsided · {n} current managers</span>
        </div>
      </Card>
    </>
  );
}
