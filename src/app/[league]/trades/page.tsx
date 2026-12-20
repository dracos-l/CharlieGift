import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Tip } from "@/components/tip";
import { TradeCard } from "@/components/trade-card";
import { Card, Empty, PageTitle, Skeleton } from "@/components/ui";
import { int, signedInt } from "@/lib/format";
import { loadLeague } from "@/lib/league";
import { leagueTrades, tradeLedger } from "@/lib/stats/trades";
import { managerName } from "@/lib/stats/util";
import { getDynastyValues, RA_ATTRIBUTION } from "@/lib/values/rosteraudit";

export const metadata: Metadata = { title: "Trades" };

export default function Page(props: PageProps<"/[league]/trades">) {
  return <Suspense fallback={<Skeleton rows={3} />}><Trades {...props} /></Suspense>;
}

async function Trades({ params, searchParams }: PageProps<"/[league]/trades">) {
  const [{ league }, sp] = await Promise.all([params, searchParams]);
  const filter = typeof sp.manager === "string" ? sp.manager : null;
  const [{ archive: a, me }, values] = await Promise.all([loadLeague(league), getDynastyValues()]);
  const all = leagueTrades(a, values);
  const shown = filter ? all.filter((t) => t.sides.some((s) => s.userId === filter)) : all;

  // League-wide ledger for the summary table.
  const managers = Object.keys(a.managers).filter((id) => all.some((t) => t.sides.some((s) => s.userId === id)));
  const ledger = managers.map((id) => ({ id, ...tradeLedger(all, id) })).sort((x, y) => y.value - x.value);
  const bySeason = new Map<string, typeof shown>();
  for (const t of shown) bySeason.set(t.season, [...(bySeason.get(t.season) ?? []), t]);

  return (
    <>
      <PageTitle
        title="Trades"
        subtitle={<>Every trade in league history, graded by what each side is worth today. Picks count as the players they became. {values.available && <a href={RA_ATTRIBUTION.url} className="underline">{RA_ATTRIBUTION.text}</a>}</>}
      />
      {!values.available && <p className="rounded-xl bg-surface px-4 py-3 text-sm text-muted">Trade values are unavailable right now, so trades are shown with points only.</p>}

      {!filter && ledger.length > 0 && (
        <Card label="Trade ledger" className="px-4 py-4">
          <div className="px-3"><h2 className="text-lg font-semibold">Who wins trades</h2><p className="text-sm text-muted">Value received minus value given, across every trade. Select a manager to see only their trades.</p></div>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-control text-left text-xs uppercase tracking-[0.6px] text-muted">
                  <th className="py-3 pl-3 font-semibold">Manager</th>
                  <th className="py-3 text-right font-semibold">Trades</th>
                  <th className="py-3 text-right font-semibold"><Tip tip="Trades where this manager's side is worth more today, by more than 10%.">Won</Tip></th>
                  <th className="py-3 text-right font-semibold"><Tip tip="Dynasty value received minus value given, across every trade, valued today." align="right">Value net</Tip></th>
                  <th className="hidden py-3 pr-3 text-right font-semibold sm:table-cell"><Tip tip="Points scored as starters by the players received minus the players given up, after each trade." align="right">Points net</Tip></th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((r) => (
                  <tr key={r.id} className={`border-t border-hairline ${r.id === me ? "bg-accent-tint" : ""}`}>
                    <td className="py-1 pl-3"><Link href={`/${league}/trades?manager=${r.id}`} className={`inline-block py-2 hover:underline ${r.id === me ? "font-semibold text-accent" : ""}`}>@{managerName(a, r.id)}</Link></td>
                    <td className="py-3 text-right">{r.count}</td>
                    <td className="py-3 text-right">{r.wins}</td>
                    <td className={`py-3 text-right font-semibold ${r.value < 0 ? "text-negative" : ""}`}>{values.available ? signedInt(r.value) : "–"}</td>
                    <td className="hidden py-3 pr-3 text-right text-muted sm:table-cell">{signedInt(r.points)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <nav aria-label="Filter by manager" className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        <Link href={`/${league}/trades`} aria-current={!filter ? "page" : undefined} className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-3 text-sm sm:min-h-9 ${!filter ? "border-accent bg-accent font-semibold text-white" : "border-control bg-surface text-ink-2"}`}>All {all.length}</Link>
        {ledger.map((r) => (
          <Link key={r.id} href={`/${league}/trades?manager=${r.id}`} aria-current={filter === r.id ? "page" : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-3 text-sm sm:min-h-9 ${filter === r.id ? "border-accent bg-accent font-semibold text-white" : "border-control bg-surface text-ink-2"}`}>
            @{managerName(a, r.id)} {r.count}
          </Link>
        ))}
      </nav>

      {!shown.length && <Empty>No trades yet.</Empty>}
      {[...bySeason.entries()].map(([season, list]) => (
        <section key={season} aria-label={`${season} trades`} className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">{season} <span className="font-normal text-muted">· {list.length} trade{list.length === 1 ? "" : "s"}</span></h2>
          {list.map((t) => <TradeCard key={t.id} trade={t} a={a} me={me} league={league} />)}
        </section>
      ))}
      {values.available && <p className="text-sm text-muted">Value today = dynasty value on a 0–10,000 scale ({int(10000)} is the most valuable player). <a href={RA_ATTRIBUTION.url} className="underline">{RA_ATTRIBUTION.text}</a>.</p>}
    </>
  );
}
