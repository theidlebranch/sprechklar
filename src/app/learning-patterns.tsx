import Link from "next/link";
import { learningRules, progression } from "../lib/learning-progress";
import { resolveLearnerId } from "../server/access";
import { learningHistory } from "../server/memory";
import { sessionDate } from "./history/session-time";
import { Forget } from "./settings/memory/forget";

const labels = { mistake: "Corrected", independent: "Used independently", prompted: "Used with help" };

export async function LearningPatterns({ manage = false }: { manage?: boolean }) {
  const learner = await resolveLearnerId();
  const rows = await learningHistory(learner).catch(() => null);
  if (!rows) return <p role="alert">Learning memory is unavailable. Try again later.</p>;
  const groups = Array.from(Map.groupBy(rows, (row) => row.patternId).values())
    .map((history) => ({ history, ...progression(history) }))
    .filter((group) => manage || group.affected >= learningRules.recurring);
  return (
    <section className="settings-card grid gap-4" aria-label="Learning patterns">
      <div className="flex flex-wrap justify-between gap-2">
        <h2>Learning patterns</h2>
        {!manage && <Link href="/settings/memory">Manage memory →</Link>}
      </div>
      {!groups.length && (
        <p className="text-muted">
          {manage ? "No saved patterns yet." : "A pattern appears here after corrections in two conversations."}
        </p>
      )}
      {Array.from(
        Map.groupBy(groups, (g) => g.history[0]!.category),
        ([category, items]) => (
          <div key={category}>
            <h3>{category}</h3>
            {items.map(({ history, state, counts, affected }) => {
              const first = history[0]!;
              const last = history.at(-1)!;
              return (
                <details key={first.patternId} className="border-t border-line py-3">
                  <summary className="cursor-pointer">
                    <strong>{first.title}</strong> · {state}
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
                    {manage && <Forget pattern={first.patternId} />}
                  </div>
                </details>
              );
            })}
          </div>
        ),
      )}
      {manage && (
        <div className="flex flex-wrap justify-between gap-4">
          <a href="/settings/memory/export" download>
            Export learning memory
          </a>
          {rows.length > 0 && <Forget />}
        </div>
      )}
    </section>
  );
}
