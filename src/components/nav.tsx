"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { slug: "rankings", label: "Rankings" },
  { slug: "records", label: "Records" },
  { slug: "rivalries", label: "Rivalries" },
  { slug: "managers", label: "Managers" },
  { slug: "trades", label: "Trades" },
  { slug: "awards", label: "Awards" },
];

const useTab = () => {
  const parts = usePathname().split("/").filter(Boolean);
  return { leagueId: parts[0], tab: parts[1] ?? "rankings" };
};

export function Tabs() {
  const { leagueId, tab } = useTab();
  return (
    <nav aria-label="Sections" className="hidden gap-7 md:flex">
      {TABS.map((t) => {
        const active = t.slug === tab;
        return (
          <Link
            key={t.slug}
            href={`/${leagueId}/${t.slug}`}
            aria-current={active ? "page" : undefined}
            className={`border-b-2 py-2.5 ${active ? "border-accent font-semibold text-ink" : "border-transparent text-muted hover:text-ink"}`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomTabs() {
  const { leagueId, tab } = useTab();
  return (
    <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-6 border-t border-line bg-surface px-1 pt-1.5 pb-[max(env(safe-area-inset-bottom),12px)] md:hidden">
      {TABS.map((t) => {
        const active = t.slug === tab;
        return (
          <Link
            key={t.slug}
            href={`/${leagueId}/${t.slug}`}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 items-center justify-center text-[11px] ${active ? "font-semibold text-accent" : "text-muted"}`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function LeagueSwitcher({ leagues }: { leagues: { id: string; name: string }[] }) {
  const { leagueId, tab } = useTab();
  const current = leagues.find((l) => l.id === leagueId);
  return (
    <details className="group relative">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-[10px] border border-control bg-surface px-3.5 text-sm font-semibold">
        {current?.name ?? "League"}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden className="text-muted">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </summary>
      <ul className="absolute left-0 z-20 mt-2 min-w-56 rounded-xl border border-line bg-surface p-1 shadow-lg">
        {leagues.map((l) => (
          <li key={l.id}>
            <Link
              href={`/${l.id}/${tab === "managers" ? "managers" : tab}`}
              aria-current={l.id === leagueId ? "page" : undefined}
              className={`block rounded-lg px-3 py-2 text-sm hover:bg-page ${l.id === leagueId ? "font-semibold text-accent" : ""}`}
            >
              {l.name}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
