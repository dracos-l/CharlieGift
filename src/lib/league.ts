import { notFound } from "next/navigation";
import { getArchive, getSiteContext } from "@/lib/archive/load";

/** The archive for a league route, plus who the site is for. 404s on unknown leagues. */
export async function loadLeague(leagueId: string) {
  const [ctx, archive] = await Promise.all([getSiteContext(), getArchive(leagueId)]);
  if (!archive || !archive.seasons.length) notFound();
  return { ctx, archive, me: ctx.userId };
}
