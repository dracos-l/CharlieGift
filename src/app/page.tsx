import { siteConfig } from "@/site.config";

export default function Home() {
  return (
    <main className="mx-auto max-w-[1040px] px-6 py-8">
      <h1 className="text-[32px] font-bold leading-tight tracking-tight">{siteConfig.siteTitle}</h1>
      <p className="mt-2 text-muted">Setting up…</p>
    </main>
  );
}
