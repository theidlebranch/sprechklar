import Link from "next/link";
import type { Sequence } from "../lib/follow-up";
import { setDismissed } from "./suggestion-action";

export function draftHref(item: Sequence) {
  return `/?practise=${encodeURIComponent(item.key)}#draft`;
}

export function TryNext({ item, progress = false }: { item: Sequence; progress?: boolean }) {
  if (progress) return <section className="progress-next" aria-label="Try next">
    <div><strong>Try next: {item.title}</strong>
      <p>{item.choices[0] ? <>Try it in “{item.choices[0].title}”.</> : item.reason}</p>
    </div>
    <Link href={draftHref(item)}>Practise this</Link>
    <form action={setDismissed.bind(null, item.key, true)}><button aria-label="Dismiss suggestion">×</button></form>
  </section>;
  return (
    <section className="follow-up-card mt-[1.6rem] [scroll-margin-top:2rem] [background:color-mix(in_srgb,_var(--sage)_9%,_var(--paper))] rounded-[1.15rem] p-[clamp(1rem,_3vw,_1.6rem)] grid gap-[.55rem]" aria-label="Try next">
      <small>Try next · {item.choices[0]?.title}</small>
      <h3>{item.title}</h3>
      <p>{item.reason}</p>
      <p lang="de"><i>{item.example}</i></p>
      <div className="follow-up-actions mt-2">
        <Link href={draftHref(item)}>Practise this →</Link>
        <Link href="/progress#practice">View progress</Link>
        <form action={setDismissed.bind(null, item.key, true)}><button>Dismiss suggestion</button></form>
      </div>
    </section>
  );
}

export function PracticeHistory({ next, sequences, dismissed }: {
  next?: Sequence; sequences: Sequence[]; dismissed: string[];
}) {
  const hidden = sequences.filter(item => dismissed.includes(item.key));
  if (!next && !hidden.length) return null;
  return (
    <section id="practice" className="follow-up-history mt-[1.6rem] [scroll-margin-top:2rem]">
      {next && <TryNext item={next} progress />}
      {!!hidden.length && <details>
        <summary>Dismissed suggestions</summary>
        {hidden.map(item => <form key={item.key} action={setDismissed.bind(null, item.key, false)}>
          {item.title} <button>Allow suggestions again</button>
        </form>)}
      </details>}
    </section>
  );
}
