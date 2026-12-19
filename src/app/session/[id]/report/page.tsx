import { getActivity } from "../../../../server/activity";
import { loadCurriculum } from "../../../../server/curriculum";
import { followUp } from "../../../../lib/follow-up";
import { draftHref } from "../../../follow-up";
import { speakingPartner } from "../../../../lib/cast";
import { usage } from "../../../../lib/essentials";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageContainer } from "../../../../components/layout/page-container";
import { resolveLearnerId } from "../../../../server/access";
import { loadPractice, loadReport } from "../../../../server/conversation/store";
import { sessionDate, sessionDuration, sessionTime } from "../../../history/session-time";
import { ReportStatus } from "../report-status";
import { markedParts, transcriptCorrections } from "./corrections";
import { DeleteControls, TurnFeedback } from "./feedback";
import s from "./report.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Session report · Sprechklar" };

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const learner = await resolveLearnerId();
  const report = await loadReport(learner, id);
  if (!report) {
    const current = await loadPractice(learner, id);
    if (current && !current.ended) redirect(`/session/${id}`);
    notFound();
  }
  const { practice, revision, deleted, feedback, analysis, metrics, endedAt } = report;
  const { lesson, createdAt } = practice.spec;
  const activity = !deleted && report.status === "ready" ? await getActivity() : null;
  const next = activity?.sessions.find(item => item.hasReport && item.hasTrustedTurns)?.id === id
    ? followUp(activity.sessions, await loadCurriculum(), activity.dismissed).next : undefined;
  const corrections = transcriptCorrections(practice.turns, analysis?.mistakes ?? []);
  const trusted = practice.turns.filter(turn => turn.speaker === "learner" && !turn.disputed);
  const { words } = usage(trusted.map(turn => turn.text));

  return (
    <PageContainer>
      <div className={s.intro}>
        <h1>Session report</h1>
        <time dateTime={createdAt}>Started {sessionDate(createdAt)} · {sessionTime(createdAt)}</time>
      </div>
      <p className={s.subtitle}>{lesson.level} · {lesson.scenarioTitle}</p>
      <dl className={s.stats}>
        <div><dt>Elapsed time</dt><dd>{sessionDuration(createdAt, endedAt)}</dd></div>
        <div><dt>Your replies</dt><dd>{metrics.learnerTurns}</dd></div>
        <div><dt>Est. sentences</dt><dd>{metrics.sentences}</dd></div>
        <div><dt>Distinct word forms</dt><dd>{metrics.distinctWords}</dd></div>
      </dl>
      {deleted ? (
        <div className={s.notice}>
          <h2>Transcript deleted</h2>
          <p>Your activity counts are saved. The words from this session no longer count towards your vocabulary in Progress.</p>
        </div>
      ) : <>
        <div className={s.options}>
          {words.length > 0 && (
            <details className={s.context}>
              <summary>Words you used</summary>
              <p lang="de">{words.sort((a, b) => a.localeCompare(b, "de")).join(" · ")}</p>
            </details>
          )}
          {next && <Link href={draftHref(next)}>Practise this →</Link>}
        </div>
        <section className={s.conversation} aria-labelledby="transcript">
          <h2 id="transcript">Transcript</h2>
          {trusted.some(turn => !feedback.edited.includes(turn.index)) && (
            <ReportStatus key={revision} id={id} revision={revision} status={report.status} />
          )}
          {practice.turns.length ? (
            <ol className={s.messages}>
              {practice.turns.map(turn => (
                <li key={turn.index} id={`turn-${turn.index}`} data-speaker={turn.speaker} tabIndex={-1}>
                  <strong>{turn.speaker === "learner" ? "You" : speakingPartner(lesson, Boolean(practice.spec.open))}</strong>
                  <p lang="de">{markedParts(turn.text, corrections.get(turn.index) ?? []).map((part, i) =>
                    part.marked ? <mark key={i}>{part.text}</mark> : part.text
                  )}</p>
                  {turn.speaker === "learner" && (
                    <TurnFeedback id={id} revision={revision} turnIndex={turn.index}
                      disputed={turn.disputed} edited={feedback.edited.includes(turn.index)}
                      corrections={corrections.get(turn.index) ?? []} suggestion={feedback.suggestion}
                      dismissed={feedback.dismissed.filter(item => item.turnIndex === turn.index)}
                      checked={feedback.checked === turn.index} />
                  )}
                </li>
              ))}
            </ol>
          ) : <p>No messages were exchanged.</p>}
        </section>
      </>}
      <DeleteControls id={id} revision={revision} deleted={deleted} />
    </PageContainer>
  );
}
