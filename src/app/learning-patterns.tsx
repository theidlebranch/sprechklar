import { MemoryBrowser, type MemoryItem } from "./memory/browser";
import { memoryBand } from "./memory/band";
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
    const items = groups.map<MemoryItem>(group => {
      const { history, counts } = group;
      const last = history.at(-1)!;
      const band = memoryBand(group);
      const topic = memoryTopic(last.title);
      const example = history.findLast(row => row.outcome === (band === "Struggling" ? "mistake" : "independent")) ?? last;
      const recent = Map.groupBy(history.slice().reverse(), row => row.outcome);
      return {
        id: last.patternId, title: last.title, band, counts, date: last.date!,
        evidence: example.evidence, better: example.correction?.better, outcome: example.outcome,
        explanation: example.correction?.explanation ?? topic?.practice?.rule,
        href: topic && `/practice?tab=grammar&level=${topic.level}&topic=${topic.id}`,
        examples: Array.from(recent.values()).flatMap(rows => rows.slice(0, learningRules.examples).map(row => ({
          title: row.conversation || "Conversation", date: sessionDate(row.date!), outcome: row.outcome,
          evidence: row.evidence, better: row.correction?.better,
          href: `/session/${row.sessionId}/report#turn-${row.turn}`,
        }))),
      };
    }).sort((a,b) => Date.parse(b.date) - Date.parse(a.date));
    return <section aria-label="Learning patterns" className="grid gap-5 mt-5">
      {(items.length > 0 || !corrections?.length) && <MemoryBrowser items={items} />}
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
      {(items.length > 0 || !!corrections?.length) && <div className="text-muted"><Forget /></div>}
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
