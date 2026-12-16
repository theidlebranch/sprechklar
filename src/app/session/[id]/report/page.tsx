import { getActivity } from "../../../../server/activity";
import { loadCurriculum } from "../../../../server/curriculum";
import { followUp } from "../../../../lib/follow-up";
import { TryNext } from "../../../follow-up";
import { outcomes } from "../../../progress/recall";
import { grammarTopic } from "../../../../lib/grammar";
import { speakingPartner } from "../../../../lib/cast";
import { CastList, GoalList } from "../../../../components/practice/practice-room";
import { usage } from "../../../../lib/essentials";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowUp, ArrowDownRight, Sprout, Target } from "lucide-react";
import { PageContainer } from "../../../../components/layout/page-container";
import { resolveLearnerId } from "../../../../server/access";
import { loadPractice, loadReport } from "../../../../server/conversation/store";
import { sessionDate, sessionDuration, sessionTime } from "../../../history/session-time";
import { ReportStatus } from "../report-status";
import { SimplerReply } from "../text-practice";
import { markedParts, transcriptCorrections } from "./corrections";
import { DeleteControls, TurnFeedback } from "./feedback";
import s from "./report.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Session report · Sprechklar" };

type Evidence = { turnIndex: number; said: string };

function Quote({ item }: { item: Evidence }) {
  return (
    <a className={s.quote} href={`#turn-${item.turnIndex}`} title="View this message in the transcript">
      <q lang="de">{item.said}</q> <ArrowDownRight aria-hidden size={15} />
    </a>
  );
}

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
  const { lesson, createdAt, plan } = practice.spec;
  const activity = !deleted && report.status === "ready" ? await getActivity() : null;
  const next = activity?.sessions.find(item => item.hasReport && item.hasTrustedTurns)?.id === id
    ? followUp(activity.sessions, await loadCurriculum(), activity.dismissed).next : undefined;
  const topic = grammarTopic(practice.spec.grammarId);
  const observation = analysis?.grammar?.find(item => item.id === topic?.id);
  const corrections = transcriptCorrections(practice.turns, analysis?.mistakes ?? []);
  const firstCorrection = corrections.keys().next().value;
  const trusted = practice.turns.filter(turn => turn.speaker === "learner" && !turn.disputed);
  const canAnalyse = trusted.some(turn => !feedback.edited.includes(turn.index));
  const { expressions, words } = usage(trusted.map(turn => turn.text));

  return (
    <PageContainer className={s.page}>
      <div className={s.links} id="overview">
        <Link href="/history"><ArrowLeft size={16} aria-hidden />All sessions</Link>
        {!deleted && <a href="#transcript">Jump to transcript<ArrowDown size={16} aria-hidden /></a>}
      </div>
      <div className={s.intro}>
        <h1>Session report</h1>
        <time dateTime={endedAt}>{sessionDate(endedAt)} · {sessionTime(endedAt)}</time>
      </div>
      <h2 className={s.title}>{lesson.scenarioTitle}</h2>
      <CastList lesson={lesson} open={Boolean(practice.spec.open)} />
      <p className={s.subtitle}>{lesson.level} · {lesson.title}</p>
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
        <details className={s.context}>
          <summary>Practice goal and words you used</summary>
          {plan ? <GoalList plan={plan} turns={practice.turns} report /> : <p>{lesson.task ?? lesson.goal}</p>}
          {lesson.grammarNote && <p><strong>Grammar</strong> · {lesson.grammarNote}</p>}
          <p>Time includes listening and pauses. Word and sentence counts use your latest wording and skip disputed replies. Different forms such as <i lang="de">gehe</i> and <i lang="de">ging</i> count separately.</p>
          {expressions.length > 0 && <p><strong>Essential expressions</strong> · <span lang="de">{expressions.join(" · ")}</span></p>}
          {words.length > 0 && <p lang="de">{words.sort((a, b) => a.localeCompare(b, "de")).join(" · ")}</p>}
          <p><Link href="/vocabulary">Explore your vocabulary →</Link></p>
        </details>

        <section className={s.feedback} aria-labelledby="feedback">
          <h2 id="feedback">Feedback</h2>
          {canAnalyse || !metrics.learnerTurns
            ? <ReportStatus key={revision} id={id} revision={revision} status={report.status} />
            : <p>{trusted.length
              ? "You can request a recheck under each edited reply."
              : "Edit a disputed message in the transcript to include it in feedback."}</p>}
          {feedback.suggestion && <a className={s.jump} href={`#turn-${feedback.suggestion.turnIndex}`}>Review a new suggestion <ArrowDown size={15} aria-hidden /></a>}
          {!!metrics.recall?.length && (
            <div className={s.recall}>
              <h3 id="recall">Vocabulary recall</h3>
              {canAnalyse && !analysis && <small>These matches are provisional until we can check for corrections.</small>}
              <ul>
                {metrics.recall.map(({ id, label, outcome, evidence }) => {
                  const example = evidence.find(item => item.outcome === outcome);
                  return (
                    <li key={id}>
                      <div>
                        <strong lang="de">{label}</strong>
                        <small data-outcome={outcome}>{outcomes[outcome]}</small>
                      </div>
                      {example && <Quote item={example} />}
                      {example?.cueTurnIndex !== undefined && (
                        <small><a href={`#turn-${example.cueTurnIndex}`}>See your partner’s cue</a></small>
                      )}
                    </li>
                  );
                })}
              </ul>
              <small>
                We count your strongest match for each target. You may not have had a chance to use every word.{" "}
                <Link href="/glossary#reuse-and-recall">How recall works</Link>
              </small>
            </div>
          )}
          {topic?.practice && (
            <div className={s.context}>
              <h3>Grammar · {topic.practice.point}</h3>
              {observation ? <>
                <p>{observation.outcome === "independent" ? "You used this without an immediate cue."
                  : observation.outcome === "prompted" ? "You used this after your partner."
                  : "See the suggested correction in your message."}</p>
                <Quote item={observation} />
              </> : analysis && <p>No clear example this time. You can try it again in another conversation.</p>}
              <Link href={`/?tab=grammar&level=${topic.level}&topic=${topic.id}#lessons`}>Practise again →</Link>
            </div>
          )}
          {analysis?.strength && (
            <div className={s.strength}>
              <h3><Sprout size={19} aria-hidden />What went well</h3>
              <p>{analysis.strength.explanation}</p>
              <Quote item={analysis.strength} />
            </div>
          )}
          {analysis?.focus && (
            <div className={s.focus}>
              <h3><Target size={18} aria-hidden />Next time, try this</h3>
              <p>{analysis.focus.explanation}</p>
              <Quote item={analysis.focus} />
            </div>
          )}
          {firstCorrection !== undefined ? (
            <a className={s.jump} href={`#turn-${firstCorrection}`}>
              See corrections in the transcript <ArrowDown size={15} aria-hidden />
            </a>
          ) : canAnalyse && analysis && !analysis.strength && !analysis.focus && !observation && !metrics.recall?.length && <p>No feedback with matching transcript evidence was available.</p>}
        </section>

        {next && <TryNext item={next} />}
        <section className={s.conversation} aria-labelledby="transcript">
          <h2 id="transcript">Transcript</h2>
          {practice.turns.length ? (
            <ol className={s.messages}>
              {practice.turns.map(turn => (
                <li key={turn.index} id={`turn-${turn.index}`} data-speaker={turn.speaker} tabIndex={-1}>
                  <strong>{turn.speaker === "learner" ? "You" : speakingPartner(lesson, Boolean(practice.spec.open))}</strong>
                  <p lang="de">{markedParts(turn.text, corrections.get(turn.index) ?? []).map((part, i) =>
                    part.marked ? <mark key={i}>{part.text}</mark> : part.text
                  )}</p>
                  {turn.speaker === "learner" ? (
                    <TurnFeedback key={turn.text} id={id} revision={revision} turnIndex={turn.index} text={turn.text}
                      disputed={turn.disputed} edited={feedback.edited.includes(turn.index)}
                      corrections={corrections.get(turn.index) ?? []} suggestion={feedback.suggestion}
                      dismissed={feedback.dismissed.filter(item => item.turnIndex === turn.index)}
                      checked={feedback.checked === turn.index} />
                  ) : <SimplerReply sessionId={id} index={turn.index} />}
                </li>
              ))}
            </ol>
          ) : <p>No messages were exchanged.</p>}
          <div className={s.links}>
            <a href="#feedback"><ArrowUp size={16} aria-hidden />Back to feedback</a>
            <Link href="/">Choose another conversation</Link>
          </div>
        </section>
      </>}
      <DeleteControls id={id} revision={revision} deleted={deleted} />
    </PageContainer>
  );
}
