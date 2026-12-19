import { PracticeHome, type PracticeQuery } from "../practice-home";

export const dynamic = "force-dynamic";
export const metadata = { title: "Grammar · Sprechklar" };

export default async function Grammar({ searchParams }: { searchParams: PracticeQuery }) {
  return <PracticeHome view="grammar" searchParams={searchParams} />;
}
