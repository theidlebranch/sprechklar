import { redirect } from "next/navigation";
import type { PracticeQuery } from "../practice-home";

export default async function LegacyPage({ searchParams }: { searchParams: PracticeQuery }) {
  const { level, topic } = await searchParams;
  const params = new URLSearchParams({ tab: "grammar" });
  if (typeof level === "string") params.set("level", level);
  if (typeof topic === "string") params.set("topic", topic);
  redirect(params.size ? `/practice?${params}` : "/practice");
}
