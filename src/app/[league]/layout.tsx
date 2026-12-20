import Link from "next/link";
import { Suspense } from "react";
import { BottomTabs, LeagueSwitcher, Tabs } from "@/components/nav";
import { getSiteContext } from "@/lib/archive/load";
import { siteConfig } from "@/site.config";

async function Switcher() {
  const ctx = await getSiteContext();
  return <LeagueSwitcher leagues={ctx.leagues.map((l) => ({ id: l.league_id, name: l.name }))} />;
}

/** Prebuild the home league at deploy time, so its pages never wait on a cold cache. Other leagues build on first visit. */
export async function generateStaticParams() {
  const ctx = await getSiteContext();
  return ctx.mainLeagueId ? [{ league: ctx.mainLeagueId }] : [];
}

export default function LeagueLayout({ children }: LayoutProps<"/[league]">) {
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[1040px] flex-col gap-4 px-6 pt-5 pb-0">
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/" className="mr-2 inline-flex min-h-11 items-center text-[17px] font-bold text-ink">{siteConfig.siteTitle}</Link>
            <Suspense fallback={<div className="h-10 w-48 animate-pulse rounded-[10px] bg-line" />}>
              <Switcher />
            </Suspense>
          </div>
          <Suspense fallback={<div className="hidden h-[46px] md:block" />}>
            <Tabs />
          </Suspense>
          <div className="h-px md:hidden" />
        </div>
      </header>
      <main className="mx-auto flex max-w-[1040px] flex-col gap-6 px-6 pt-8 pb-28 md:pb-16">{children}</main>
      <footer className="mx-auto max-w-[1040px] px-6 pb-28 text-sm text-muted md:pb-10">
        Built for Charlie · Data from the <a className="underline" href="https://sleeper.com">Sleeper</a> API
      </footer>
      <Suspense fallback={null}>
        <BottomTabs />
      </Suspense>
    </>
  );
}
