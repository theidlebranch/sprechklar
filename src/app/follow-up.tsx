import Link from "next/link";
import type { Sequence } from "../lib/follow-up";
import { setDismissed } from "./suggestion-action";
import s from "./follow-up.module.css";

export function draftHref(item: Sequence) {
  return `/?practise=${encodeURIComponent(item.key)}#draft`;
}

export function TryNext({ item, progress = false }: { item: Sequence; progress?: boolean }) {
  return (
    <section className={s.card} aria-label="Try next">
      <small>Try next · {item.choices[0]?.title}</small>
      <h3>{item.title}</h3>
      <p>{item.reason}</p>
      <p lang="de"><i>{item.example}</i></p>
      <div className={s.actions}>
        <Link href={draftHref(item)}>Practise this →</Link>
        {!progress && <Link href="/progress#practice">View progress</Link>}
        <form action={setDismissed.bind(null, item.key, true)}><button>Dismiss suggestion</button></form>
      </div>
    </section>
  );
}

function Entries({ entries }: Pick<Sequence, "entries">) {
  return <ul>{entries.map(entry =>
    <li key={entry.id}>
      <Link href={`/session/${entry.id}/report`}>{entry.title}</Link>
      <span>{entry.status}</span>
      <time dateTime={entry.day}>{entry.day}</time>
    </li>)}</ul>;
}

export function PracticeHistory({ next, sequences, dismissed }: {
  next?: Sequence; sequences: Sequence[]; dismissed: string[];
}) {
  return (
    <section id="practice" className={s.history}>
      <h2>What you’re practising</h2>
      {next ? <TryNext item={next} progress /> :
        <p>Still gathering examples for your next suggestion. <Link href="/?tab=grammar#lessons">Choose a grammar topic</Link></p>}
      {sequences.map(item =>
        <details key={item.key} open={item.key === next?.key}>
          <summary>{item.title} · {item.entries.length} {item.entries.length === 1 ? "conversation" : "conversations"}</summary>
          <Entries entries={item.entries.slice(0, 3)} />
          {item.entries.length > 3 && <details>
            <summary>Earlier conversations</summary>
            <Entries entries={item.entries.slice(3)} />
          </details>}
          <div className={s.actions}>
            {!!item.choices.length && item !== next && <Link href={draftHref(item)}>Practise again →</Link>}
            {dismissed.includes(item.key) && <form action={setDismissed.bind(null, item.key, false)}>
              <button>Allow suggestions again</button>
            </form>}
          </div>
        </details>)}
    </section>
  );
}
