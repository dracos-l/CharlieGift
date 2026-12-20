"use client";

export default function LeagueError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex flex-col items-start gap-4 rounded-2xl border border-line bg-surface px-6 py-8">
      <h1 className="text-xl font-semibold">Couldn’t load this league</h1>
      <p className="text-muted">Sleeper may be slow right now. Try again in a moment.</p>
      <button onClick={reset} className="min-h-11 rounded-[10px] bg-accent px-4 font-semibold text-white">Try again</button>
    </div>
  );
}
