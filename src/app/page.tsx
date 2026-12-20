import { redirect } from "next/navigation";
import { getSiteContext } from "@/lib/archive/load";

export default async function Home() {
  const ctx = await getSiteContext();
  if (!ctx.mainLeagueId) return <main className="p-8">No Sleeper leagues found for this season.</main>;
  redirect(`/${ctx.mainLeagueId}/rankings`);
}
