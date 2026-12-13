import { PageContainer } from "../../components/layout/page-container";
import Link from "next/link";
import { resolveLearnerId } from "../../server/access";
import { listCompletedPractice } from "../../server/conversation/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "History · Sprechklar" };

const date = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "Europe/Berlin" });

export default async function HistoryPage() {
  const learner = await resolveLearnerId();
  const completed = await listCompletedPractice(learner).catch(() => null);
  return (
    <PageContainer className="practice-shell">
      <h1>Session history</h1>
      {completed === null ? <p role="alert">History is temporarily unavailable. Try reloading this page.</p>
        : completed.length === 0 ? <p>Finish a practice session to see its report here.</p>
        : (
          <ul className="lesson-list history">
            {completed.map(({ id, endedAt, lesson }) => (
              <li key={id}>
                <p>{lesson.level} · <time dateTime={endedAt}>{date.format(new Date(endedAt))}</time></p>
                <h3><Link className="current-page" href={`/session/${id}/report`}>{lesson.scenarioTitle}</Link></h3>
                <p>{lesson.title} · Completed</p>
              </li>
            ))}
          </ul>
        )}
    </PageContainer>
  );
}
