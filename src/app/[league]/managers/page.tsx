import { redirect } from "next/navigation";
import { getSiteContext } from "@/lib/archive/load";

export default async function Managers({ params }: PageProps<"/[league]/managers">) {
  const { league } = await params;
  const ctx = await getSiteContext();
  redirect(`/${league}/managers/${ctx.userId}`);
}
