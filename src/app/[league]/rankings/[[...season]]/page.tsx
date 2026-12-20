import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Tip } from "@/components/tip";
import { SeasonPicker } from "@/components/season-picker";
import { Card, CardTitle, Empty, PageTitle, Skeleton } from "@/components/ui";
import { f1, record, signed } from "@/lib/format";
import { loadLeague } from "@/lib/league";
import { powerRankings, type StrengthRow } from "@/lib/stats/strength";
import { teamName, managerName } from "@/lib/stats/util";
import type { Archive } from "@/lib/archive/types";

export const metadata: Metadata = { title: "Power rankings" };

/** The current-season view is prebuilt; other seasons build on first visit. */
export async function generateStaticParams() {
  return [{ season: [] as string[] }];
}

export default function Page(props: PageProps<"/[league]/rankings/[[...season]]">) {
  return (
    <Suspense fallback={<Skeleton rows={2} />}>
      <Rankings {...props} />
    </Suspense>
  );
}

async function Rankings({ params }: PageProps<"/[league]/rankings/[[...season]]">) {
  const { league, season: seasonParam } = await params;
  const { archive: a, me } = await loadLeague(league);
  const season = seasonParam?.[0] ?? a.seasons.find((s) => s.regularWeeks.length)?.season ?? a.seasons[0].season;
  if (!a.seasons.some((s) => s.season === season)) notFound();
  const { rows, asOfWeek } = powerRankings(a, season);
  const info = a.seasons.find((s) => s.season === season)!;

  return (
    <>
      <PageTitle
        title="Power rankings"
        subtitle={rows.length ? `${info.regularWeeks.length === 14 && info.complete ? "Final regular season" : `After week ${asOfWeek}`} · ranked by how teams score, not who they happened to play` : undefined}
        right={
          <div className="flex items-center gap-4">
            <a href="#method" className="text-sm font-medium text-accent">How it’s calculated</a>
            <SeasonPicker seasons={a.seasons.map((s) => s.season)} current={season} hrefFor={(s) => `/${league}/rankings/${s}`} />
          </div>
        }
      />
      {!rows.length ? (
        <Empty>No games have been scored yet in {season}.</Empty>
      ) : (
        <>
          <RankingsTable rows={rows} a={a} season={season} me={me} />
          <div className="grid gap-6 lg:grid-cols-2">
            <LuckChart rows={rows} me={me} a={a} season={season} />
            <RangeStrip rows={rows} me={me} a={a} season={season} />
          </div>
          <p id="method" className="max-w-[760px] text-sm leading-relaxed text-muted">
            Power = 50% all-play win rate (your score against every team, every week) + 30% points per week (scaled from the
            league’s lowest to highest) + 20% all-play over the last 3 weeks. Luck = actual wins minus the wins your all-play
            rate predicts. Regular season only.
          </p>
        </>
      )}
    </>
  );
}

function RankingsTable({ rows, a, season, me }: { rows: StrengthRow[]; a: Archive; season: string; me: string }) {
  const th = "py-3 font-semibold";
  return (
    <>
    <MobileList rows={rows} a={a} season={season} me={me} />
    <Card label="Power rankings table" className="hidden px-4 py-2 md:block">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse">
          <thead>
            <tr className="border-b border-control text-left text-xs uppercase tracking-[0.6px] text-muted">
              <th className={`${th} w-11 pl-3`}>#</th>
              <th className={`${th} w-12`}><span className="sr-only">Change since last week</span></th>
              <th className={th}>Team</th>
              <th className={`${th} text-right`}>Record</th>
              <th className={`${th} text-right`}><Tip tip={"Your record if you'd played every team every week. It strips out the luck of who you happened to face."}>All-play</Tip></th>
              <th className={`${th} text-right`}>Pts/wk</th>
              <th className={`${th} w-[200px] pl-6`}><Tip tip="0–100 strength score: 50% all-play win rate, 30% points per week, 20% all-play over the last 3 weeks." align="left">Power</Tip></th>
              <th className={`${th} pr-3 text-right`}><Tip tip="Actual wins minus the wins your all-play rate predicts. Plus means you won more than your scoring deserved." align="right">Luck</Tip></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const mine = r.userId === me;
              return (
                <tr key={r.userId} className={`border-t border-hairline ${mine ? "bg-accent-tint" : ""}`}>
                  <td className="py-3 pl-3 font-semibold">{r.rank}</td>
                  <td className={`py-3 text-sm ${r.movement > 0 ? "text-accent" : r.movement < 0 ? "text-negative" : "text-muted"}`}>
                    {r.movement > 0 ? `▲ ${r.movement}` : r.movement < 0 ? `▼ ${-r.movement}` : "–"}
                    <span className="sr-only">{r.movement ? ` places ${r.movement > 0 ? "up" : "down"}` : " no change"}</span>
                  </td>
                  <td className="py-3">
                    <span className={mine ? "font-semibold text-accent" : ""}>{teamName(a, r.userId, season)}</span>
                    <span className="ml-2 text-sm text-muted">@{managerName(a, r.userId)}</span>
                  </td>
                  <td className="py-3 text-right">{record(r.wins, r.losses, r.ties)}</td>
                  <td className="py-3 text-right text-muted">{record(r.allPlayWins, r.allPlayLosses)}</td>
                  <td className="py-3 text-right">{f1(r.pointsPerWeek)}</td>
                  <td className="py-3 pl-6">
                    <div className="flex items-center gap-2.5">
                      <div className="h-2 grow rounded-full bg-hairline">
                        <div className={`h-full rounded-full ${mine ? "bg-accent" : "bg-faint"}`} style={{ width: `${r.power}%` }} />
                      </div>
                      <span className="w-7 text-right font-semibold">{r.power}</span>
                    </div>
                  </td>
                  <td className={`py-3 pr-3 text-right font-medium ${r.luck < -0.05 ? "text-negative" : "text-muted"}`}>{signed(r.luck)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
    </>
  );
}

function MobileList({ rows, a, season, me }: { rows: StrengthRow[]; a: Archive; season: string; me: string }) {
  return (
    <Card label="Power rankings" className="px-4 py-1 md:hidden">
      <ol>
        {rows.map((r) => {
          const mine = r.userId === me;
          return (
            <li key={r.userId} className={`grid grid-cols-[24px_minmax(0,1fr)_64px] items-center gap-3 border-t border-hairline py-2.5 first:border-t-0 ${mine ? "-mx-4 bg-accent-tint px-4" : ""}`}>
              <span className="font-semibold">{r.rank}</span>
              <div className="flex min-w-0 flex-col gap-1.5">
                <div className="flex justify-between gap-2 text-[15px]">
                  <span className={`truncate ${mine ? "font-semibold text-accent" : ""}`}>{teamName(a, r.userId, season)}</span>
                  <span className="shrink-0 text-muted">{record(r.wins, r.losses, r.ties)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-1.5 grow rounded-full bg-hairline"><div className={`h-full rounded-full ${mine ? "bg-accent" : "bg-faint"}`} style={{ width: `${r.power}%` }} /></div>
                  <span className="w-6 text-right text-sm font-semibold">{r.power}</span>
                </div>
              </div>
              <span className={`text-right text-xs ${r.luck < -0.05 ? "text-negative" : "text-muted"}`}>{signed(r.luck)} luck</span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

function LuckChart({ rows, me, a, season }: { rows: StrengthRow[]; me: string; a: Archive; season: string }) {
  const games = (r: StrengthRow) => r.wins + r.losses + r.ties;
  return (
    <Card label="Luck versus skill" className="flex flex-col gap-4 px-7 py-6">
      <CardTitle sub="Above the line: more wins than their scoring deserved. Hover or tap a dot for details.">Lucky or good?</CardTitle>
      <div role="group" aria-label={`Actual win rate against all-play win rate for ${rows.length} teams`} className="relative mx-2 mt-2 mb-7 ml-8 h-72 border-b border-l border-control">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 h-full w-full">
          <line x1="0" y1="100" x2="100" y2="0" stroke="#c4cad3" strokeWidth="1" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
        </svg>
        {rows.map((r) => {
          const x = r.allPlayPct * 100, y = games(r) ? ((r.wins + r.ties / 2) / games(r)) * 100 : 0;
          const mine = r.userId === me;
          // Flip the tooltip so it stays inside the chart near the right edge and the top.
          const alignRight = x > 60, below = y > 75;
          const label = `${teamName(a, r.userId, season)} (@${managerName(a, r.userId)}): ${record(r.wins, r.losses, r.ties)}, all-play ${record(r.allPlayWins, r.allPlayLosses)}, luck ${signed(r.luck)} wins`;
          return (
            <div key={r.userId} className="group absolute z-10 hover:z-30 focus-within:z-30" style={{ left: `${x}%`, bottom: `${y}%` }}>
              <button type="button" aria-label={label}
                className={`absolute -left-[11px] -bottom-[11px] flex size-[22px] cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent`}>
                <span className={`rounded-full transition-transform group-hover:scale-125 ${mine ? "size-3 bg-accent ring-2 ring-white" : "size-2.5 bg-faint group-hover:bg-ink-2 group-focus-within:bg-ink-2"}`} />
              </button>
              <div role="tooltip" aria-hidden="true"
                className={`pointer-events-none invisible absolute w-56 rounded-lg bg-ink px-3 py-2.5 text-left text-xs leading-relaxed text-white opacity-0 shadow-lg transition-opacity group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 ${alignRight ? "right-2" : "left-2"} ${below ? "top-3" : "bottom-3"}`}>
                <div className="text-sm font-semibold">{teamName(a, r.userId, season)}</div>
                <div className="text-white/70">@{managerName(a, r.userId)} · power rank {r.rank}</div>
                <div className="mt-1.5 grid grid-cols-[1fr_auto] gap-x-3">
                  <span className="text-white/70">Record</span><span className="text-right">{record(r.wins, r.losses, r.ties)} ({f1(y)}%)</span>
                  <span className="text-white/70">All-play</span><span className="text-right">{record(r.allPlayWins, r.allPlayLosses)} ({f1(x)}%)</span>
                  <span className="text-white/70">Luck</span><span className="text-right font-semibold">{signed(r.luck)} wins</span>
                </div>
                <div className="mt-1.5 text-white/70">{r.luck >= 1 ? "Won more than their scoring deserved" : r.luck <= -1 ? "Won less than their scoring deserved" : "Record about matches their scoring"}</div>
              </div>
            </div>
          );
        })}
        {rows.filter((r) => r.userId === me).map((r) => (
          <span key="me" aria-hidden className="pointer-events-none absolute mb-1.5 ml-2.5 text-xs font-semibold text-accent" style={{ left: `${r.allPlayPct * 100}%`, bottom: `${games(r) ? ((r.wins + r.ties / 2) / games(r)) * 100 : 0}%` }}>
            {managerName(a, r.userId)}
          </span>
        ))}
        <span className="absolute top-1.5 left-[8%] text-xs font-semibold text-accent">Lucky</span>
        <span className="absolute right-[8%] bottom-2 text-xs font-semibold text-negative">Unlucky</span>
        <span className="absolute bottom-[3%] left-[14%] text-xs text-muted">Fair line</span>
        <span className="absolute -bottom-6 left-0 text-xs text-muted">0%</span>
        <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 text-xs text-muted">All-play win rate</span>
        <span className="absolute right-0 -bottom-6 text-xs text-muted">100%</span>
        <span className="absolute top-0 -left-7 rotate-180 text-xs text-muted [writing-mode:vertical-rl]">Actual win rate</span>
      </div>
    </Card>
  );
}

function RangeStrip({ rows, me, a, season }: { rows: StrengthRow[]; me: string; a: Archive; season: string }) {
  const lo = Math.floor(Math.min(...rows.map((r) => r.low)) / 10) * 10;
  const hi = Math.ceil(Math.max(...rows.map((r) => r.high)) / 10) * 10;
  const x = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  return (
    <Card label="Weekly scoring range" className="flex flex-col gap-3 px-7 py-6">
      <CardTitle sub="Each team's lowest to highest week; dot = average">Steady or boom-bust?</CardTitle>
      {rows.map((r) => {
        const mine = r.userId === me;
        return (
          <div key={r.userId} className="grid grid-cols-[140px_minmax(0,1fr)] items-center gap-3 text-sm" title={`${teamName(a, r.userId, season)}: ${f1(r.low)}–${f1(r.high)}, avg ${f1(r.pointsPerWeek)}`}>
            <span className={`truncate ${mine ? "font-semibold text-accent" : "text-muted"}`}>{managerName(a, r.userId)}</span>
            <div className="relative h-3.5">
              <div className="absolute top-1.5 h-0.5 bg-[#c4cad3]" style={{ left: x(r.low), width: `calc(${x(r.high)} - ${x(r.low)})` }} />
              <div className={`absolute top-0.5 -ml-[5px] size-2.5 rounded-full ${mine ? "bg-accent" : "bg-ink-2"}`} style={{ left: x(r.pointsPerWeek) }} />
            </div>
          </div>
        );
      })}
      <div className="grid grid-cols-[140px_minmax(0,1fr)] gap-3 text-xs text-muted">
        <span />
        <div className="flex justify-between"><span>{lo}</span><span>{Math.round((lo + hi) / 2)}</span><span>{hi} pts</span></div>
      </div>
    </Card>
  );
}
