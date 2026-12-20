import { redirect } from "next/navigation";

export default async function LeagueIndex({ params }: PageProps<"/[league]">) {
  const { league } = await params;
  redirect(`/${league}/rankings`);
}
