import { Tip } from "@/components/tip";
import Link from "next/link";
import type { Archive } from "@/lib/archive/types";
import { int } from "@/lib/format";
import { roundName, type Trade, type TradeAsset } from "@/lib/stats/trades";
import { managerName } from "@/lib/stats/util";
import { Card } from "./ui";

const article = (w: string | null) => (w && /^[aeiou]/.test(w) ? "an" : "a");

function Asset({ x, a, league }: { x: TradeAsset; a: Archive; league: string }) {
  if (x.kind === "faab") {
    return (
      <li className="flex items-baseline justify-between gap-3 py-1.5">
        <span><span className="mr-2 inline-block w-7 text-xs font-semibold text-muted">$</span>${x.amount} FAAB</span>
        <span className="shrink-0 text-sm text-muted">–</span>
      </li>
    );
  }
  if (x.kind === "player") {
    return (
      <li className="flex items-baseline justify-between gap-3 py-1.5">
        <span className="min-w-0"><span className="mr-2 inline-block w-7 text-xs font-semibold text-muted">{x.pos}</span>{x.name}</span>
        <span className="shrink-0 text-sm text-muted">{x.value ? int(x.value) : "–"}</span>
      </li>
    );
  }
  const from = x.fromUserId ? <> (<Link href={`/${league}/managers/${x.fromUserId}`} className="hover:underline">@{managerName(a, x.fromUserId)}</Link>&rsquo;s)</> : null;
  return (
    <li className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="min-w-0">
        <span className="mr-2 inline-block w-7 text-xs font-semibold text-muted">PK</span>
        {x.season} {roundName(x.round)}{from}
        {x.became ? (
          <span className="block pl-9 text-sm text-muted">became <span className="text-ink-2">{x.became.name}</span> ({x.became.pos}, pick {x.became.slot})</span>
        ) : (
          <span className="block pl-9 text-sm text-muted">not drafted yet · <Tip tip="Early, mid or late is estimated from the original team's current power rank: bottom third early, top third late. Picks two or more years out count as mid." align="left">valued as {article(x.tier)} {x.tier} {roundName(x.round)}</Tip></span>
        )}
      </span>
      <span className="shrink-0 text-sm text-muted">{x.value ? int(x.value) : "–"}</span>
    </li>
  );
}

const date = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" });

export function TradeCard({ trade: t, a, me, league }: { trade: Trade; a: Archive; me: string; league: string }) {
  const total = t.sides.reduce((s, x) => s + x.value, 0);
  const valued = total > 0;
  return (
    <Card className="flex flex-col gap-4 px-6 py-5" label={`Trade, ${t.season} week ${t.week}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="text-muted">{date(t.created)} · {t.season} week {t.week}</span>
        {valued && (
          <span className={t.winnerId ? "font-semibold" : "text-muted"}>
            <Tip tip="The gap in value today between the two sides. Within 10% counts as about even." align="right">{t.winnerId ? <>@{managerName(a, t.winnerId)} won by {int(t.valueGap)}</> : "About even"}</Tip>
          </span>
        )}
      </div>
      <div className={`grid gap-6 ${t.sides.length > 2 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
        {t.sides.map((s) => {
          const mine = s.userId === me, won = t.winnerId === s.userId;
          return (
            <div key={s.userId} className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <Link href={`/${league}/managers/${s.userId}`} className={`font-semibold hover:underline ${mine ? "text-accent" : ""}`}>@{managerName(a, s.userId)}</Link>
                <span className="text-sm text-muted">got</span>
                {won && <span className="rounded-full bg-accent-tint px-2 py-0.5 text-xs font-semibold text-accent">Won</span>}
              </div>
              <ul className="divide-y divide-hairline">
                {s.received.length ? s.received.map((x, i) => <Asset key={i} x={x} a={a} league={league} />) : <li className="py-1.5 text-muted">Nothing recorded in Sleeper</li>}
              </ul>
              <dl className="mt-1 grid grid-cols-2 gap-2 border-t border-hairline pt-3">
                <div><dt className="text-xs text-muted"><Tip tip="RosterAudit dynasty value on a 0–10,000 scale, as of today. Used picks count as the player drafted with them." align="left">Value today</Tip></dt><dd className={`text-xl font-bold ${won ? "text-accent" : ""}`}>{valued ? int(s.value) : "–"}</dd></div>
                <div><dt className="text-xs text-muted"><Tip tip="Points these players scored in this manager's starting lineup from the trade onward, across later seasons too." align="left">Points since, as starters</Tip></dt><dd className="text-xl font-bold">{int(s.points)}</dd></div>
              </dl>
            </div>
          );
        })}
      </div>
      {valued && t.sides.length === 2 && (
        <div className="h-1.5 overflow-hidden rounded-full bg-[#c4cad3]" role="img" aria-label={`Value split ${Math.round((t.sides[0].value / total) * 100)}% to ${Math.round((t.sides[1].value / total) * 100)}%`}>
          <div className={`h-full ${t.winnerId === t.sides[1].userId ? "bg-faint" : "bg-accent"}`} style={{ width: `${(t.sides[0].value / total) * 100}%` }} />
        </div>
      )}
    </Card>
  );
}
