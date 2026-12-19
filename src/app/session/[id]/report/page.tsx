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
      <div className="report-intro flex flex-wrap items-baseline justify-between gap-y-[.4rem] gap-x-4">
        <h1>Session report</h1>
        <time dateTime={createdAt}>Started {sessionDate(createdAt)} · {sessionTime(createdAt)}</time>
      </div>
      <p className="mt-1 text-muted wrap-anywhere">{lesson.level} · {lesson.scenarioTitle}</p>
      <dl className="report-stats grid grid-cols-[repeat(4,_1fr)] gap-4 bg-surface border border-solid border-line py-[.9rem] px-[1.1rem] rounded-[1.1rem] mt-4">
        <div><dt>Elapsed time</dt><dd>{sessionDuration(createdAt, endedAt)}</dd></div>
        <div><dt>Your replies</dt><dd>{metrics.learnerTurns}</dd></div>
        <div><dt>Est. sentences</dt><dd>{metrics.sentences}</dd></div>
        <div><dt>Distinct word forms</dt><dd>{metrics.distinctWords}</dd></div>
      </dl>
      {deleted ? (
        <div className="report-notice grid gap-2 min-w-0 mt-8 pt-6 [border-top:var(--card-border)]">
          <h2>Transcript deleted</h2>
          <p>Your activity counts are saved. The words from this session no longer count towards your vocabulary in Progress.</p>
        </div>
      ) : <>
        <div className="report-options flex flex-wrap items-baseline justify-between gap-y-[.4rem] gap-x-4">
          {words.length > 0 && (
            <details className="report-context min-w-0 [flex:1_1_12rem]">
              <summary>Words you used</summary>
              <p lang="de">{words.sort((a, b) => a.localeCompare(b, "de")).join(" · ")}</p>
            </details>
          )}
          {next && <Link href={draftHref(next)}>Practise this →</Link>}
        </div>
        <section className="report-conversation mt-[1.4rem]" aria-labelledby="transcript">
          <div className="flex items-center flex-wrap gap-x-4 gap-y-1">
            <h2 id="transcript">Transcript</h2>
            <ReportStatus id={id} revision={revision} status={report.status} />
          </div>
          {analysis?.memoryIncomplete && <p className="text-muted text-sm">Some learning patterns could not be saved.</p>}
          {practice.turns.length ? (
            <ol className="report-messages grid gap-[.8rem]">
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
