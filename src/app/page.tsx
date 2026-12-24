import { redirect } from "next/navigation";
import { PracticeHome, type PracticeQuery } from "./practice-home";

export const dynamic = "force-dynamic";
export const metadata = { title: "Today · Sprechklar" };

export default async function Today({ searchParams }: { searchParams: PracticeQuery }) {
  const { tab, level, topic } = await searchParams;
  if (tab === "grammar") {
    const params = new URLSearchParams();
    if (typeof level === "string") params.set("level", level);
    if (typeof topic === "string") params.set("topic", topic);
    redirect(`/practice?tab=grammar&${params}`);
  }
  return <PracticeHome view="today" searchParams={searchParams} />;
}
