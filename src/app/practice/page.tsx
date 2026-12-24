import { PracticeHome, type PracticeQuery } from "../practice-home";

export const dynamic = "force-dynamic";
export const metadata = { title: "Practice · Sprechklar" };

export default async function Practice({ searchParams }: { searchParams: PracticeQuery }) {
  return <PracticeHome view="practice" searchParams={searchParams} />;
}
