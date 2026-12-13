import { PageContainer } from "../../../../components/layout/page-container";
import { notFound, redirect } from "next/navigation";
import { resolveLearnerId } from "../../../../server/access";
import { loadPractice, loadReport } from "../../../../server/conversation/store";
import { ReportStatus } from "../report-status";
import { SimplerReply } from "../text-practice";

export const dynamic = "force-dynamic";
export const metadata = { title: "Session report · Sprechklar" };

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const learner = await resolveLearnerId();
  const practice = await loadPractice(learner, id);
  if (!practice) notFound();
  if (!practice.ended) redirect(`/session/${id}`);
  const report = await loadReport(learner, id);
  if (!report) notFound();
  const { lesson } = practice.spec;
  const { analysis, metrics } = report;

  return (
    <PageContainer className="report-shell">
      <p className="practice-level">{lesson.level} · {lesson.title}</p>
      <h1>Session report</h1>
      <p className="practice-role">{lesson.scenarioTitle}</p>
      {lesson.grammarNote && <p className="practice-role"><strong>Grammar</strong> · {lesson.grammarNote}</p>}
      <dl className="report-metrics">
        <div><dt>Your turns</dt><dd>{metrics.learnerTurns}</dd></div>
        <div><dt>Estimated sentences</dt><dd>{metrics.sentences}</dd></div>
        <div><dt>Distinct word forms</dt><dd>{metrics.distinctWords}</dd></div>
      </dl>
      <div className="report-grid">
        <section className="report-panel" aria-labelledby="feedback">
          <h2 id="feedback">Feedback</h2>
          <ReportStatus id={id} status={report.status} />
          {analysis?.mistakes.length ? <>
            <h3>Corrections</h3>
            <ul className="report-corrections">
              {analysis.mistakes.map((item, index) => (
                <li key={index}>
                  <a href={`#turn-${item.turnIndex}`}><q lang="de">{item.said}</q></a>
                  <strong lang="de">{item.better}</strong>
                  <p>{item.explanation}</p>
                </li>
              ))}
            </ul>
          </> : null}
          {analysis?.strength && <><h3>What went well</h3><p><a href={`#turn-${analysis.strength.turnIndex}`}><q lang="de">{analysis.strength.said}</q></a> {analysis.strength.explanation}</p></>}
          {analysis?.focus && <><h3>Next practice</h3><p><a href={`#turn-${analysis.focus.turnIndex}`}><q lang="de">{analysis.focus.said}</q></a> {analysis.focus.explanation}</p></>}
          {analysis && !analysis.mistakes.length && !analysis.strength && !analysis.focus && <p>No feedback with matching transcript evidence was available.</p>}
        </section>
        <section className="report-panel" aria-labelledby="transcript">
          <h2 id="transcript">Transcript</h2>
          {practice.turns.length ? (
            <ol className="transcript report-transcript">
              {practice.turns.map((turn) => (
                <li key={turn.index} id={`turn-${turn.index}`} data-speaker={turn.speaker}>
                  <strong>{turn.speaker === "learner" ? "You" : lesson.partnerRole}</strong>
                  <p lang="de">{turn.speaker === "learner" ? turn.submittedText ?? turn.rawTranscript : turn.text}</p>
                  {turn.speaker === "learner" && turn.submittedText !== undefined && (
                    <details><summary>Original recognition</summary><p lang="de">{turn.rawTranscript}</p></details>
                  )}
                  {turn.speaker === "partner" && <SimplerReply sessionId={id} index={turn.index} />}
                </li>
              ))}
            </ol>
          ) : <p>No messages were exchanged.</p>}
        </section>
      </div>
    </PageContainer>
  );
}
