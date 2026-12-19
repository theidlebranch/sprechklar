import Link from "next/link";
import type { Sequence } from "../lib/follow-up";
import { setDismissed } from "./suggestion-action";

export function draftHref(item: Sequence) {
  return `/?practise=${encodeURIComponent(item.key)}#draft`;
}

export function TryNext({ item, progress = false }: { item: Sequence; progress?: boolean }) {
  return (
    <section className="follow-up-card mt-[1.6rem] [scroll-margin-top:2rem] [background:color-mix(in_srgb,_var(--sage)_9%,_var(--paper))] rounded-[1.15rem] p-[clamp(1rem,_3vw,_1.6rem)] grid gap-[.55rem]" aria-label="Try next">
      <small>Try next · {item.choices[0]?.title}</small>
      <h3>{item.title}</h3>
      <p>{item.reason}</p>
      <p lang="de"><i>{item.example}</i></p>
      <div className="follow-up-actions mt-2">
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
  if (!next && !sequences.length) return null;
  return (
    <section id="practice" className="follow-up-history mt-[1.6rem] [scroll-margin-top:2rem]">
      <h2>What you’re practising</h2>
      {next && <TryNext item={next} progress />}
      {sequences.map(item =>
        <details key={item.key} open={item.key === next?.key}>
          <summary>{item.title} · {item.entries.length} {item.entries.length === 1 ? "conversation" : "conversations"}</summary>
          <Entries entries={item.entries.slice(0, 3)} />
          {item.entries.length > 3 && <details>
            <summary>Earlier conversations</summary>
            <Entries entries={item.entries.slice(3)} />
          </details>}
          <div className="follow-up-actions mt-2">
            {!!item.choices.length && item !== next && <Link href={draftHref(item)}>Practise again →</Link>}
            {dismissed.includes(item.key) && <form action={setDismissed.bind(null, item.key, false)}>
              <button>Allow suggestions again</button>
            </form>}
          </div>
        </details>)}
    </section>
  );
}
