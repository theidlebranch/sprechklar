"use client";

import { ArrowLeft, ArrowRight, ExternalLink, X } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { RULES } from "../../lib/memory-v1/scoring";
import { rejectEvidence } from "./reject";
import { sessionDate } from "../history/session-time";
import { Forget } from "../settings/memory/forget";
import type { memoryBoard } from "./board";

type Props = ReturnType<typeof memoryBoard>;
type MemoryItem = Props["items"][number];
type Example = MemoryItem["evidence"][number] | Props["words"][number];

const status = { work: "Needs work", getting: "Getting there", strong: "Strong", new: "Not enough yet" };
const outcome = { correct: "Correct", prompted: "With help", mistake: "Wrong", empty: "Not tried" };
const dots = Array.from({ length: RULES.window }, (_, i) => {
  const angle = (i / RULES.window) * 2 * Math.PI - Math.PI / 2;
  return { cx: (50 + 40 * Math.cos(angle)).toFixed(1), cy: (50 + 40 * Math.sin(angle)).toFixed(1) };
});

function Ring({ item, current }: { item: MemoryItem; current?: Example }) {
  return <svg className="memory-ring" viewBox="0 0 100 100" aria-hidden="true">
    {item.status === "strong" && <circle cx="50" cy="50" r="27" className="memory-glow" />}
    {dots.map((point, index) => {
      const example = item.ring[index];
      const result = example?.outcome ?? "empty";
      return <circle key={index} {...point} data-result={result}
        data-current={!!current && example?.observationId === current.observationId}
        r="7" style={current ? undefined : { animationDelay: index * 35 + "ms" }} />;
    })}
    <text x="50" y="58" textAnchor="middle">{item.level}</text>
  </svg>;
}

export function MemoryBrowser({ items, words, focusIds }: Props) {
  const [selected, select] = useState<string>();
  // Retain the trigger through a refresh even after rejecting its final example.
  const [initial] = useState(() => new Set(items.filter(item => item.evidence.length).map(item => item.id)));
  const visible = items.filter(item => item.starter !== false || item.evidence.length || initial.has(item.id) || selected === item.id);
  const current = visible.find(item => item.id === selected);
  const groups = Map.groupBy(visible, item => item.group);
  return <div className="memory-browser">
    <div className="memory-head text-muted mb-3">
      <p>Your last 10 tries per topic. Tap a ring.</p>
      <div className="memory-key">
        {Object.entries(outcome).map(([id, label]) =>
          <span key={id}><i aria-hidden data-result={id} />{label}</span>)}
      </div>
    </div>
    <div className="memory-board grid grid-cols-2 gap-3">
      {Array.from(groups, ([group, rows]) =>
        <section key={group} className="memory-group" data-compact={group === "Word order and sentences" || group === "Prepositions"}>
          <h2>{group}</h2>
          {rows.map(item =>
            <button key={item.id} className="memory-topic" data-status={item.status}
              aria-haspopup="dialog" onClick={event => { event.currentTarget.focus(); select(item.id); }}>
              <Ring item={item} />
              <strong>{item.short}</strong>
              <span className="sr-only">
                {item.short !== item.title && item.title} {item.level}
              </span>
              <small>{status[item.status]}</small>
              <span className="sr-only">{item.correct} of {item.attempts} correct without help.
                {item.ring.map(row => outcome[row.outcome]).join(", ")}</span>
            </button>)}
        </section>)}
    </div>
    <button className="memory-words" aria-haspopup="dialog" onClick={event => { event.currentTarget.focus(); select("words"); }}>
      {words.length} {words.length === 1 ? "word" : "words"} to make yours
    </button>
    {(current || selected === "words") && <Detail item={current} examples={current?.evidence ?? words}
      focus={!!current && focusIds.includes(current.id)} onClose={() => select(undefined)} />}
  </div>;
}

function Detail({ item, examples, focus, onClose }: {
  item?: MemoryItem; examples: Example[]; focus: boolean; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [position, setPosition] = useState(0);
  const index = Math.min(position, examples.length - 1);
  const example = examples[index];
  const search = item?.search;
  const outsideRing = item && !item.ring.some(row => row.observationId === example?.observationId);
  useEffect(() => { dialog.current?.showModal(); }, []);

  return <dialog className="memory-sheet" ref={dialog} aria-labelledby="memory-title"
    onClose={onClose} onClick={event => {
      if (event.target === event.currentTarget) dialog.current?.close();
    }} onKeyDown={event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "ArrowLeft" && index > 0) setPosition(index - 1);
      if (event.key === "ArrowRight" && index < examples.length - 1) setPosition(index + 1);
    }}>
    <div className="memory-content relative [padding:24px_22px_14px]">
      <button className="memory-close absolute top-2.5 right-2.5 [border:none] p-0 w-10.5 rounded-full" aria-label="Close" onClick={() => dialog.current?.close()}><X size={18} /></button>
      {item && <Ring item={item} current={example} />}
      <h2 id="memory-title">{item?.title ?? "Words"}</h2>
      {item && <div className="memory-score mt-1.5" data-status={item.status}>
        <strong>{status[item.status]}</strong>
        {focus && " · Suggested focus"}
        {item.trend && (item.trend === "up" ? " · Trending up" : " · Trending down")}
        {item.evidence.length > 0 && <details>
          <summary>{item.correct} of {item.attempts} correct · {item.sessions} {item.sessions === 1 ? "conversation" : "conversations"}</summary>
          <p>Dots run clockwise from the top, oldest first. Uses with help appear in the ring.
            The score skips them and counts up to {RULES.window} recent tries, at most {RULES.perSession} per conversation.</p>
          <p>After {RULES.minAttempts} tries across {RULES.minSessions} conversations, below {RULES.workBelow * 100}% is
            Needs work. Strong takes at least {RULES.strongAt * 100}% across {RULES.strongSessions} conversations.
            Other scores are Getting there.</p>
        </details>}
      </div>}
      {example ? <>
        <div className="memory-quote" aria-live="polite" aria-atomic="true">
          {example.correction && <del lang="de">{example.quote}</del>}
          <strong lang="de">{example.correction ?? example.quote}</strong>
          <small>{outcome[example.outcome]}{outsideRing && " · Outside the ring"} · {sessionDate(example.date)} {`· Turn ${example.turn + 1}`}</small>
          <a className="memory-open" href={`/session/${example.sessionId}/report#turn-${example.turn}`}>
            Open conversation <ArrowRight size={15} aria-hidden />
          </a>
        </div>
        <div className="memory-nav">
          <button aria-label="Previous example" disabled={index === 0} onClick={() => setPosition(index - 1)}><ArrowLeft size={18} /></button>
          <span aria-live="polite">{index + 1} of {examples.length}</span>
          <button aria-label="Next example" disabled={index === examples.length - 1} onClick={() => setPosition(index + 1)}><ArrowRight size={18} /></button>
        </div>
      </> : <p className="memory-empty text-muted [margin:32px_0]">{!item ? "No vocabulary examples yet." :
        "No proof for this topic yet."}</p>}
      <div className="memory-links">
        {search && <a target="_blank" rel="noopener noreferrer"
          href={`https://www.youtube.com/results?search_query=${encodeURIComponent(search)}`}>
          Look it up on YouTube <ExternalLink size={13} aria-hidden />
        </a>}
      </div>
      {example && <div className="memory-actions" key={example.observationId}>
        <Reject id={example.observationId} kind={item ? "grammar" : "word"} />
        {item && <Forget skill={item.id} />}
      </div>}
    </div>
  </dialog>;
}

function Reject({ id, kind }: { id: string; kind: "grammar" | "word" }) {
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  if (!confirming) return <button onClick={() => setConfirming(true)}>This is wrong</button>;
  return <div role="group" aria-label="Remove example">
    <p>Remove just this example from Memory? Your report will stay.</p>
    <button autoFocus disabled={pending} onClick={() => start(async () => {
      try {
        await rejectEvidence({ id, kind });
      } catch {
        setFailed(true);
      }
    })}>{pending ? "Removing…" : "Remove example"}</button>
    <button disabled={pending} onClick={() => { setConfirming(false); setFailed(false); }}>Cancel</button>
    {failed && <p role="alert">Could not remove this example. Please try again.</p>}
  </div>;
}
