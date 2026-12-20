import Link from "next/link";

/** A small dropdown of links to the same page in other seasons. No client JS needed. */
export function SeasonPicker({ seasons, current, hrefFor }: { seasons: string[]; current: string; hrefFor: (s: string) => string }) {
  if (seasons.length < 2) return null;
  return (
    <details className="relative">
      <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-[10px] border border-control bg-surface px-3.5 text-sm font-medium">
        {current}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden className="text-muted">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </summary>
      <ul className="absolute right-0 z-20 mt-2 min-w-28 rounded-xl border border-line bg-surface p-1 shadow-lg">
        {seasons.map((s) => (
          <li key={s}>
            <Link href={hrefFor(s)} aria-current={s === current ? "page" : undefined} className={`block rounded-lg px-3 py-2 text-sm hover:bg-page ${s === current ? "font-semibold text-accent" : ""}`}>
              {s}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  );
}
