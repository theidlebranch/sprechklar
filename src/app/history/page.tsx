import { grammarTopic } from "../../lib/grammar";
import Link from "next/link";
import { ArrowUpRight, MessageCircle, Clock3 } from "lucide-react";
import { PageContainer } from "../../components/layout/page-container";
import { resolveLearnerId } from "../../server/access";
import { listCompletedPractice } from "../../server/conversation/store";
import { sessionDate, sessionDuration, sessionTime } from "./session-time";
import s from "./history.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "History · Sprechklar" };

export default async function HistoryPage() {
  const learner = await resolveLearnerId();
  const completed = await listCompletedPractice(learner).catch(() => null);
  return (
    <PageContainer className={s.page}>
      <h1>Session history</h1>
      {completed === null ? <p role="alert">History is temporarily unavailable. Try reloading this page.</p>
        : completed.length === 0 ? (
          <section className={s.empty}>
            <MessageCircle aria-hidden size={30} />
            <h2>Your conversations will appear here</h2>
            <p>Finish a session to revisit what you said and see your feedback.</p>
            <Link href="/">Choose a conversation</Link>
          </section>
        ) : (
          <>
            <p>Open a session to see your activity and any saved feedback.</p>
            {Array.from(Map.groupBy(completed, row => sessionDate(row.endedAt)), ([day, sessions]) => (
              <section key={day} className={s.day}>
                <h2>{day}</h2>
                <ul className={`history ${s.list}`}>
                  {sessions.map(({ id, startedAt, endedAt, lesson, grammarId, focus, metrics, deleted }) => (
                    <li key={id}>
                      <Link href={`/session/${id}/report`}>
                        <time dateTime={endedAt}>{sessionTime(endedAt)}</time>
                        <span className={s.name}>
                          <strong>{lesson.scenarioTitle}</strong>
                          <span>{lesson.level} · {lesson.title}</span>
                          {deleted && <span>Transcript deleted · Activity only</span>}
                          {!deleted && focus && <span>Expression · <i lang="de">{focus}</i></span>}
                          {!deleted && grammarId && <span>Grammar · {grammarTopic(grammarId)?.title ?? grammarId}</span>}
                        </span>
                        <span className={s.detail}>
                          {!metrics || metrics.learnerTurns > 0 ? <>
                            <Clock3 size={15} aria-hidden />{sessionDuration(startedAt, endedAt)}
                            {metrics && <span> · {metrics.learnerTurns} {metrics.learnerTurns === 1 ? "reply" : "replies"}</span>}
                          </> : "No messages"}
                        </span>
                        <ArrowUpRight aria-hidden size={18} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
    </PageContainer>
  );
}
