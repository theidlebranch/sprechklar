"use client";

import { ArrowUpRight, Clock3, Ellipsis, MessageCircle, Target } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { z } from "zod";
import { postPractice } from "../practice-request";
import { durationLabel } from "../progress/progress";
import { sessionDate, sessionTime } from "./session-time";

type Session = {
  id: string;
  revision: number;
  title: string;
  level: string;
  detail: string;
  endedAt: string;
  activeMs: number | null;
  count: number | null;
  total: number;
  completed: boolean;
  deleted: boolean;
};

const filters = ["All", "Completed", "Unfinished"] as const;
const date = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", day: "numeric", month: "short" });

function SessionActions({ session }: { session: Session }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState("");

  function remove(action: "deleteSession" | "deleteTranscript") {
    const message = action === "deleteTranscript"
      ? "Delete the transcript, feedback and recall evidence? Your activity counts will stay in History."
      : "Delete this session and all its data from History and Progress?";
    if (menu.current) menu.current.open = false;
    if (!window.confirm(`${session.title} · ${date.format(new Date(session.endedAt))}\n\n${message} This cannot be undone. Cards already in Anki stay there.`)) return;
    setError("");
    start(async () => {
      try {
        await postPractice(`/api/sessions/${session.id}/feedback`, { action, revision: session.revision }, z.object({ ok: z.literal(true) }));
        router.refresh();
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : "Could not delete. Please try again.");
      }
    });
  }

  return <>
    <details ref={menu} className="session-actions" name="session-actions"
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }}
      onKeyDown={event => {
        if (event.key === "Escape") {
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }
      }}>
      <summary aria-label={`Manage ${session.title}`}><Ellipsis size={18} aria-hidden /></summary>
      <div>
        {!session.deleted && <button disabled={busy} onClick={() => remove("deleteTranscript")}>Delete transcript, keep activity</button>}
        <button disabled={busy} onClick={() => remove("deleteSession")}>Delete session</button>
      </div>
    </details>
    {error && <p className="col-span-full" role="alert">{error}</p>}
  </>;
}

export function HistoryList({ sessions }: { sessions: Session[] }) {
  const [filter, select] = useState<typeof filters[number]>("All");
  if (!sessions.length) return <section className="session-empty">
    <MessageCircle size={24} aria-hidden />
    <h2>Ready for your first conversation?</h2>
    <p>Finish a conversation to see your report here.</p>
    <Link href="/">Choose a conversation</Link>
  </section>;

  const visible = sessions.filter(row => filter === "All" || row.completed === (filter === "Completed"));
  return <div className="history grid gap-6 text-sm">
    <div role="group" aria-label="Filter sessions" className="session-filters flex gap-1.5">
      {filters.map(name => <button key={name} aria-pressed={name === filter} onClick={() => select(name)}>{name}</button>)}
    </div>
    {!visible.length && <p role="status">No {filter.toLowerCase()} conversations.</p>}
    {Array.from(Map.groupBy(visible, row => sessionDate(row.endedAt)), ([day, rows]) =>
      <section key={day}>
        <h2>{day} <span>{rows.length} {rows.length === 1 ? "session" : "sessions"}</span></h2>
        <ul>{rows.map(row => <li key={row.id}>
          <div className="session-title">
            <strong>{row.title}</strong><span>{row.level}</span>
            {row.detail && <small>{row.detail}</small>}
          </div>
          <time dateTime={row.endedAt}>{sessionTime(row.endedAt)}</time>
          <span title="Active speaking and typing time"><Clock3 size={14} aria-hidden />
            <span className="sr-only">Speaking time</span>{durationLabel(row.activeMs)}</span>
          <span><Target size={14} aria-hidden /><span className="sr-only">Goals completed</span>
            {row.total && row.count !== null ? `${row.count} of ${row.total}` : "—"}</span>
          <Link href={`/session/${row.id}/report`}>View report <span className="sr-only">for {row.title}</span><ArrowUpRight size={14} aria-hidden /></Link>
          <SessionActions session={row} />
        </li>)}</ul>
      </section>)}
  </div>;
}
