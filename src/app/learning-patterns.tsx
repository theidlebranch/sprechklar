import { ChevronRight } from "lucide-react";
import { memoryTopic } from "../lib/grammar";
import { EmptyState } from "../components/ui/foundations";
import Link from "next/link";
import { learningRules, progression } from "../lib/learning-progress";
import { resolveLearnerId } from "../server/access";
import { learningHistory, reportCorrections } from "../server/memory";
import { sessionDate } from "./history/session-time";
import { Forget } from "./settings/memory/forget";

const labels = { mistake: "Corrected", independent: "Used independently", prompted: "Used with help" };

export async function LearningPatterns({ manage = false, table = false }: { table?: boolean; manage?: boolean }) {
  const learner = await resolveLearnerId();
  const rows = await learningHistory(learner, manage).catch(() => null);
  if (!rows) return <p role="alert">Learning memory is unavailable. Try again later.</p>;
  const groups = Array.from(Map.groupBy(rows, (row) => row.patternId).values())
    .map((history) => ({ history, ...progression(history) }))
    .filter((group) => manage || table && group.affected > 0 || group.affected >= learningRules.recurring);
  if (manage) {
    const corrections = await reportCorrections(learner, rows).catch(() => null);
    if (!groups.length && corrections?.length === 0) return <EmptyState title="No examples saved yet"
      description="After a conversation, your report can add corrections and examples of German you used independently or with help." />;
    const needsPractice = (state: string) => state === "Recurring" || state === "Needs attention again";
    const sections = [
      { title: "Worth revisiting", items: groups.filter(group => needsPractice(group.state)) },
      { title: "Recent corrections", items: groups.filter(group => !needsPractice(group.state) && group.affected && !group.streak) },
      { title: "Used independently", items: groups.filter(group => !needsPractice(group.state) && group.streak) },
      { title: "Used with help", items: groups.filter(group => !group.affected && !group.streak) },
    ];
    return <section aria-label="Learning patterns" className="grid gap-6 mt-6">
      {sections.map(({title, items}) => items.length > 0 && <div key={title}>
        <h2 className="mb-2 text-base font-medium">{title} <span className="text-muted">{items.length}</span></h2>
        <div className="rounded-xl border border-line bg-surface divide-y divide-line">
          {items.sort((a,b) => (b.history.at(-1)?.date ?? "").localeCompare(a.history.at(-1)?.date ?? "")).map(({history, state, counts, streak}) => {
            const last = history.at(-1)!;
            const topic = memoryTopic(last.title);
            const sessions = new Set(history.map(item => item.sessionId)).size;
            const example = needsPractice(state) || (counts.mistake && !streak)
              ? history.findLast(item => item.outcome === "mistake") ?? last
              : history.findLast(item => item.outcome === "independent") ?? last;
            return <details key={last.patternId} className="group">
              <summary className="flex items-center gap-3 cursor-pointer px-4 py-3 list-none hover:bg-wash">
                <ChevronRight className="shrink-0 text-muted group-open:rotate-90" size={16} aria-hidden />
                <span className="grid gap-1 min-w-0 flex-1">
                  <strong className="font-medium wrap-anywhere">{last.title}</strong>
                  <span lang="de" className="text-sm wrap-anywhere">
                    {example.correction ? <><del className="text-muted">{example.evidence}</del>
                      {" → "}<strong className="text-accent font-medium">{example.correction.better}</strong></> : example.evidence}
                  </span>
                </span>
                <span className="text-right text-[13px] max-w-32">
                  <span className="inline-block rounded-md bg-wash px-2 py-0.5">{state === "Observed"
                    ? sessions + (sessions === 1 ? " session" : " sessions")
                    : state}</span>
                  <span className="hidden sm:block text-muted mt-1">{sessionDate(last.date!)}</span>
                </span>
              </summary>
              <div className="grid gap-3 px-4 sm:pl-11 pb-4 text-sm">
                <p className="text-muted">{counts.mistake} corrected · {counts.independent} independent · {counts.prompted} with help</p>
                {example.correction ? <p>{example.correction.explanation}</p> :
                  topic?.practice && <p>{topic.practice.rule}</p>}
                <ul className="grid gap-2">
                  {history.slice(-learningRules.examples).reverse().map((row, i) =>
                    <li key={i} className="flex flex-wrap justify-between gap-x-3 border-t border-line pt-2">
                      <span lang="de" className="wrap-anywhere">{row.evidence}{row.correction && <> → {row.correction.better}</>}</span>
                      <Link className="text-muted underline" href={`/session/${row.sessionId}/report#turn-${row.turn}`}>{labels[row.outcome]} · {sessionDate(row.date!)}</Link>
                    </li>)}
                </ul>
                <div className="flex flex-wrap justify-between gap-3">
                  {topic && <Link className="font-medium text-accent" href={`/practice?tab=grammar&level=${topic.level}&topic=${topic.id}`}>Practise this topic →</Link>}
                  <Forget pattern={last.patternId} />
                </div>
              </div>
            </details>;
          })}
        </div>
      </div>)}
      {corrections === null ? <p role="alert">Report corrections are unavailable. Try again later.</p> :
        corrections.length > 0 && <details open={!groups.length} className="rounded-xl border border-line bg-surface">
          <summary className="cursor-pointer px-4 py-3 font-medium">Corrections from reports ({corrections.length})</summary>
          <p className="px-4 pb-3 text-sm text-muted">These corrections have no matching pattern yet and don’t affect your trends.</p>
          {corrections.map(item => <div key={item.id} className="grid gap-1 border-t border-line px-4 py-3 text-sm">
            <p lang="de" className="wrap-anywhere"><del className="text-muted">{item.said}</del> → <strong className="text-accent font-medium">{item.better}</strong></p>
            <p>{item.explanation}</p>
            <Link className="text-muted underline" href={`/session/${item.sessionId}/report#turn-${item.turnIndex}`}>Report · {sessionDate(item.date)}</Link>
          </div>)}
        </details>}
      <div className="text-muted"><Forget /></div>
    </section>;
  }
  if (table) return <section className="pattern-table">
    <div className="flex justify-between"><h2>Mistakes by pattern</h2><Link href="/memory">Manage memory →</Link></div>
    {!groups.length ? <EmptyState title="No patterns yet" description="Saved corrections will appear here."/> :
      <div className="overflow-auto"><table className="w-full text-left whitespace-nowrap">
        <thead><tr>{["Pattern","Count","First seen","Last seen","Trend","Status"].map(label => <th key={label}>{label}</th>)}</tr></thead>
        <tbody>{groups.map(({history,counts,state}) => {
          const first = history[0]!;
          const last = history.at(-1)!;
          const status = state === "Consistent" ? "Beaten" : state === "Improving" ? "Improving" : "Active";
          return <tr key={first.patternId}><td><Link href={`/session/${last.sessionId}/report#turn-${last.turn}`}>{first.title}</Link></td>
            <td>{counts.mistake}</td><td>{sessionDate(first.date!)}</td><td>{sessionDate(last.date!)}</td>
            <td>{status !== "Active" ? "↘" : state === "Needs attention again" || state === "Recurring" ? "↗" : "→"}</td>
            <td>{status}</td></tr>;
        })}</tbody>
      </table></div>}
  </section>;
  return (
    <section className="settings-card grid gap-4" aria-label="Learning patterns">
      <div className="flex flex-wrap justify-between gap-2">
        <h2>Learning patterns</h2>
        <Link href="/memory">Manage memory →</Link>
      </div>
      {!groups.length && (
        <p className="text-muted">
          A pattern appears here after corrections in two conversations.
        </p>
      )}
      {Array.from(
        Map.groupBy(groups, (g) => g.history[0]!.category),
        ([category, items]) => (
          <div key={category}>
            <h3 className="mb-2 text-muted">{category}</h3>
            {items.map(({ history, state, counts, affected }) => {
              const first = history[0]!;
              const last = history.at(-1)!;
              return (
                <details key={first.patternId} className="border-t border-line py-3">
                  <summary className="cursor-pointer">
                    <span className="font-medium">{first.title}</span> <span className="text-muted text-[13px]">· {state}</span>
                  </summary>
                  <div className="mt-3 grid gap-3 text-sm justify-items-start">
                    <p>
                      {counts.mistake} corrections across {affected} conversations · {counts.independent} independent
                      uses · {counts.prompted} with help
                    </p>
                    <p className="text-muted">
                      First seen {sessionDate(first.date!)} · Last seen {sessionDate(last.date!)}
                    </p>
                    <ul className="grid gap-2">
                      {history
                        .slice(-learningRules.examples)
                        .reverse()
                        .map((row, i) => (
                          <li key={i}>
                            <span lang="de" className="wrap-anywhere">
                              {row.evidence}
                            </span>{" "}
                            · {labels[row.outcome]} ·{" "}
                            <Link href={`/session/${row.sessionId}/report#turn-${row.turn}`}>
                              {sessionDate(row.date!)}
                            </Link>
                          </li>
                        ))}
                    </ul>
                  </div>
                </details>
              );
            })}
          </div>
        ),
      )}
    </section>
  );
}
