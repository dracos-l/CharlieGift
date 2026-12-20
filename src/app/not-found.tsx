import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-[640px] flex-col items-start gap-4 px-6 py-16">
      <h1 className="text-[32px] font-bold">Not found</h1>
      <p className="text-muted">That league or page doesn’t exist.</p>
      <Link href="/" className="font-semibold text-accent">Back to the almanac</Link>
    </main>
  );
}
