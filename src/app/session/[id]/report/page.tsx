import { goalSource } from "../../../../lib/schemas/session";
import { CircleCheck, Crosshair, ArrowRight, ChevronDown } from "lucide-react";
import { correctionKey } from "../../../../server/conversation/learning";
import { Trends } from "./trends";
import { PlayGerman } from "../browser-speech";
import { ReportView, Repeat, Transcript, TranscriptLine } from "./view";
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
import { DeleteControls, Dismiss, TurnFeedback } from "./feedback";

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

  const { detail } = report;
  const { plan, unit, scenario, open, grammarId, targetWords, recallTargets } = practice.spec;
  const { evidence, measurements, current } = detail;
  const goals = new Map<number, number>();
  for (const reply of practice.turns) {
    if (reply.speaker !== "partner") continue;
    for (const goal of reply.check.achieved ?? []) {
      const index = goalSource(reply.check, reply.index, goal);
      if (plan?.goals[goal] && !goals.has(goal) && trusted.some(turn => turn.index === index)) goals.set(goal, index);
    }
  }
  const all = [...corrections].flatMap(([turnIndex, items]) => items.map(item => {
    const key = correctionKey(item);
    const patterns = evidence.filter(e => e.turnIndex === turnIndex && e.key === key).map(e => e.title);
    return { ...item, turnIndex, patterns };
  }));
  const writing = all.filter(item => item.writingOnly);
  const spoken = all.filter(item => !item.writingOnly);
  const featured = spoken.slice(0, 2);
  const independent = evidence.filter(e => e.outcome === "independent")
    .sort((a,b) => Number(b.improved) - Number(a.improved));
  const wins = independent.map(({turnIndex, said, improved, title}) => ({
    turnIndex, said, explanation: improved
      ? `${title} · Used independently after an earlier correction.`
      : `${title} · Used independently.`,
  }));
  const strength = analysis?.strength;
  if (strength && trusted.some(t => t.index === strength.turnIndex && t.text.includes(strength.said))) {
    wins.splice(independent[0]?.improved ? 1 : 0, 0, strength);
  }
  if (!wins.length && plan) {
    for (const [goal, turnIndex] of goals) {
      const turn = trusted.find(t => t.index === turnIndex);
      if (turn && !corrections.has(turnIndex)) {
        wins.push({turnIndex, said: turn.text, explanation: `Goal reached · ${plan.goals[goal]}`});
        break;
      }
    }
  }
  const highlights = wins.filter((win,i) => wins.findIndex(w => w.said === win.said) === i).slice(0,2);
  const groups = new Map<string, typeof spoken>();
  for (const item of spoken) {
    for (const title of item.patterns.length ? item.patterns : ["Other spoken corrections"]) {
      groups.set(title, [...(groups.get(title) ?? []), item]);
    }
  }
  for (const e of evidence) if (!groups.has(e.title) && e.outcome !== "mistake") groups.set(e.title, []);
  const recall = metrics.recall;
  function card(item: typeof all[number]) {
    const {turnIndex, said, better, explanation} = item;
    return <article className="report-card" key={all.indexOf(item)}>
      <div className="report-change">
        <span lang="de">{said}</span><ArrowRight size={16} aria-hidden/>
        <strong lang="de">{better}</strong>
        {!item.writingOnly && <PlayGerman id={id + "-finding-" + all.indexOf(item)} text={better} />}
      </div>
      {explanation && <p>{explanation}</p>}
      <div className="report-controls flex flex-wrap items-center justify-between gap-x-3">
        <a href={`#turn-${turnIndex}`}>Turn {turnIndex + 1}{item.patterns.map(title => " · " + title)}</a>
        <Dismiss {...{id, revision, turnIndex, said, better}} />
      </div>
    </article>;
  }
  const nerd = !deleted && <div className="grid grid-cols-1 gap-7">
    <Trends current={current} previous={detail.previous}/>
    {groups.size > 0 && <section className="report-patterns"><h2>Patterns and evidence</h2>
      {[...groups].map(([title, items]) => <article key={title}>
        <h3>{title}</h3>
        {items.map(item => <p key={all.indexOf(item)} >
          <a href={`#turn-${item.turnIndex}`}>Turn {item.turnIndex+1}</a> · <span lang="de">{item.said} → {item.better}</span>

        </p>)}
        {evidence.filter(e => e.title === title && e.outcome !== "mistake").map((e,i) =>
          <p key={i}><a href={`#turn-${e.turnIndex}`}>Turn {e.turnIndex+1}</a> · {e.outcome} · <q lang="de">{e.said}</q></p>)}
      </article>)}
    </section>}
    {!!measurements.length && <section className="min-w-0"><h2>Reply details</h2>
      <details className="report-definitions"><summary>How to read these numbers</summary><p>Latency runs from the end of partner playback to your first keystroke or speech onset. Edits count character changes between dictation and submission, including punctuation and typed additions. They don’t tell us why you edited. Hint tier ranges from 0 (none) to 3.</p></details>
      <div className="overflow-x-auto mt-3" tabIndex={0} role="region" aria-label="Reply measurements">
        <table className="w-full text-sm text-left tabular-nums">
          <thead><tr>{["Turn","Input","Latency (ms)","Words","Edits","Hint tier","Goals reached"].map(label => <th key={label}>{label}</th>)}</tr></thead>
          <tbody>{measurements.map(row => <tr key={row.index}>
            <td><a href={`#turn-${row.index}`}>{row.index+1}</a></td><td>{row.inputMode ?? "—"}</td>
            <td>{row.responseLatencyMs ?? "—"}</td><td>{row.words}</td><td>{row.editDistance ?? "—"}</td><td>{row.hintTierUsed ?? "—"}</td>
            <td>{plan?.goals.filter((_,i) => goals.get(i) === row.index).join(" · ") || "—"}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>}
  </div>;
  return <PageContainer>
    <ReportView initial={detail.mode} nerd={nerd}>
      <section className="report-intro flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1 basis-56">
          <h2>{lesson.scenarioTitle} <span>{lesson.level}</span></h2>
          <time dateTime={createdAt}>Started {sessionDate(createdAt)} · {sessionTime(createdAt)} · {sessionDuration(createdAt, endedAt)}</time>
        </div>
        {!deleted && plan && trusted.length > 0 && <details>
          <summary className="flex gap-3 items-center">
            <svg width="40" height="40" viewBox="0 0 42 42" className="text-sage" aria-hidden fill="none" stroke="currentColor" strokeWidth="4">
              <circle cx="21" cy="21" r="18" opacity=".16"/>
              <circle cx="21" cy="21" r="18" pathLength="100" strokeDasharray={100 * goals.size / plan.goals.length + " 100"} transform="rotate(-90 21 21)"/>
            </svg>
            <span>Attempt {plan.attempt}<br/><strong>{goals.size} of {plan.goals.length} goals reached</strong></span><ChevronDown size={14} aria-hidden/>
          </summary>
          {plan.goals.map((goal,i) => <p key={i}>{goals.has(i) ? <a href={`#turn-${goals.get(i)}`}>✓ {goal}</a> : "○ " + goal}</p>)}
        </details>}
      </section>
      {deleted ? <section><h2>Transcript deleted</h2><p>Your activity counts are saved. These words no longer count towards your vocabulary.</p></section> : <>
        <ReportStatus id={id} revision={revision} status={report.status} />
        {analysis?.memoryIncomplete && <p>Your report is saved. {analysis.memoryIssue === "evidence"
          ? "Memory skipped examples that couldn’t be verified against your messages."
          : analysis.memoryIssue === "classification"
            ? "Some examples couldn’t be matched to a learning pattern."
            : "Some examples couldn’t be saved to Memory."}</p>}
        <div className="report-summary">
        {!!highlights.length && <section className="report-wins"><h2><CircleCheck size={17} aria-hidden/>Nice work</h2>
          {highlights.map(w => <div key={w.said} className="mt-3">
            <a lang="de" href={`#turn-${w.turnIndex}`}>„{w.said}“</a><p>{w.explanation}</p>
          </div>)}
        </section>}
        {!!featured.length && <section><h2><Crosshair size={17} aria-hidden/>Focus next time</h2>{featured.map(card)}
          {spoken.length > featured.length && <details className="mt-3"><summary>More spoken corrections ({spoken.length-featured.length})</summary>{spoken.slice(featured.length).map(card)}</details>}
        </section>}
        </div>
        {(feedback.dismissed.length > 0 || feedback.suggestion) && <a href={`#turn-${feedback.suggestion?.turnIndex ?? feedback.dismissed[0]?.turnIndex}`}>Review feedback in transcript →</a>}
      </>}
      <div className="report-data">
        <dl className="report-stats">
          <div><dt>Measured speech</dt><dd>{current.speaking === null ? "—" : current.speaking.toFixed(1)+" s"}</dd></div>
          <div><dt>Your replies</dt><dd>{metrics.learnerTurns}</dd></div>
          <div><dt>Distinct words</dt><dd>{metrics.distinctWords}</dd></div>
          <div><dt>Independent recall</dt><dd>{recall?.length ? recall.filter(r => r.outcome === "independent").length + "/" + recall.length : "—"}</dd></div>
        </dl>
        {!!recall?.length && <details><summary>Target words</summary>{recall.map(r => <p key={r.id}>{r.label} · {r.outcome}</p>)}</details>}
        {!!words.length && <details className="report-context"><summary>Words you used</summary><p lang="de">{words.sort((a,b) => a.localeCompare(b,"de")).join(" · ")}</p></details>}
      {!deleted && <>
        {!!writing.length && <details><summary>Writing polish ({writing.length})</summary>
          <p>These suggestions are for written German. You can leave them for your next writing session.</p>{writing.map(card)}
        </details>}
        <Transcript reviewing={!!feedback.suggestion}>
          <ol className="report-messages grid gap-3 mt-4">
            {practice.turns.map(turn => {
              const items = corrections.get(turn.index) ?? [];
              const selected = featured.filter(item => item.turnIndex === turn.index);
              const line = (notes: typeof items) => markedParts(turn.text, notes).map((part,i) =>
                part.marked ? <mark key={i}>{part.text}</mark> : part.text);
              return <li key={turn.index} id={`turn-${turn.index}`} data-speaker={turn.speaker} tabIndex={-1}>
                <strong>{turn.speaker === "learner" ? "You" : speakingPartner(lesson, Boolean(open))}</strong>
                <p lang="de">{items.length !== selected.length ? <TranscriptLine simple={line(selected)} nerd={line(items)}/> : line(items)}</p>
                {turn.speaker === "learner" && <TurnFeedback id={id} revision={revision} turnIndex={turn.index}
                  disputed={turn.disputed} edited={feedback.edited.includes(turn.index)}
                  corrections={items} suggestion={feedback.suggestion}
                  dismissed={feedback.dismissed.filter(item => item.turnIndex === turn.index)}
                  checked={feedback.checked === turn.index} />}
              </li>;
            })}
          </ol>
          {!practice.turns.length && <p>No messages were exchanged.</p>}
        </Transcript>
      </>}
      </div>
      {!deleted && <div className="actions gap-4">
          <Repeat unitId={unit} scenarioId={scenario} open={open} grammarId={grammarId} focus={targetWords[0]}
            manualTarget={recallTargets?.filter(t => !targetWords.includes(t.label)).map(t => t.label).join("\n")}/>
          {next ? <Link href={draftHref(next)}>Practise this →</Link> : <Link href="/practice">Choose a scenario →</Link>}
        </div>}
    </ReportView>
    <DeleteControls id={id} revision={revision} deleted={deleted}/>
  </PageContainer>;
}
