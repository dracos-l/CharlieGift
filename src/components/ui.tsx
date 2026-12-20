import type { ReactNode } from "react";

export function Card({ children, className = "", label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <section aria-label={label} className={`rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgba(16,24,40,0.05)] ${className}`}>
      {children}
    </section>
  );
}

export function PageTitle({ title, subtitle, right }: { title: string; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-col gap-1.5">
        <h1 className="text-[32px] font-bold leading-tight tracking-[-0.6px]">{title}</h1>
        {subtitle && <p className="text-muted">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function CardTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-lg font-semibold">{children}</h2>
      {sub && <p className="text-sm text-muted">{sub}</p>}
    </div>
  );
}

export function StatTile({ label, value, sub, highlight }: { label: string; value: ReactNode; sub?: ReactNode; highlight?: boolean }) {
  return (
    <Card className={`flex flex-col gap-1 px-6 py-5 ${highlight ? "outline outline-1 outline-accent" : ""}`}>
      <span className="text-sm text-muted">{label}</span>
      <span className="mt-1 text-[28px] font-bold leading-tight">{value}</span>
      {sub && <span className="text-sm text-muted">{sub}</span>}
    </Card>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <Card className="px-6 py-10 text-center text-muted">{children}</Card>;
}

/** Grey placeholder blocks shown while a page loads. */
export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading">
      <div className="h-10 w-64 animate-pulse rounded-lg bg-line" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-40 animate-pulse rounded-2xl bg-line/60" />
      ))}
    </div>
  );
}
