import { PracticeHome, type PracticeQuery } from "../practice-home";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lessons · Sprechklar" };

export default async function Lessons({ searchParams }: { searchParams: PracticeQuery }) {
  return <PracticeHome view="lessons" searchParams={searchParams} />;
}
