"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Button, Input, Select } from "../../components/ui/controls";
import type { library } from "../../server/vocabulary";

const pageSize = 20;
const searchText = (text: string) => text.normalize("NFC").toLowerCase().replaceAll("|", "");
const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const initial = { query: "", topic: "", used: false, page: 1, entry: "" };

// Keep Back navigation local to this tab without putting learner searches into URLs or storage.
const views = new Map<string, typeof initial>();

function Pagination({ page, pages, change }: { page: number; pages: number; change: (n: number) => void }) {
  if (pages <= 1) return null;
  const center = Math.max(3, Math.min(page, pages - 2));
  const numbers = Array.from({ length: pages }, (_, i) => i + 1)
    .filter(n => n === 1 || n === pages || Math.abs(n - center) <= 1);
  return (
    <nav className="vocabulary-pagination" aria-label="Vocabulary pages">
      <Button aria-label="Previous page" disabled={page === 1} onClick={() => change(page - 1)}><ChevronLeft size={17} /></Button>
      {numbers.map((n, i) => (
        <span key={n}>
          {n > (numbers[i - 1] ?? 0) + 1 && <span aria-hidden>…</span>}
          <Button aria-label={`Page ${n}`} aria-current={page === n ? "page" : undefined} onClick={() => change(n)}>{n}</Button>
        </span>
      ))}
      <Button aria-label="Next page" disabled={page === pages} onClick={() => change(page + 1)}><ChevronRight size={17} /></Button>
    </nav>
  );
}

export function Browser({ collection, items, tracking }: {
  collection: string; items: ReturnType<typeof library>; tracking: boolean;
}) {
  const [view, setView] = useState(() => views.get(collection) ?? initial);
  const results = useRef<HTMLDivElement>(null);
  const topics = useMemo(() => [...new Set(items.map(item => item.topic).filter(Boolean))].sort((a,b) => a.localeCompare(b, "de")), [items]);
  const topic = topics.includes(view.topic) ? view.topic : "";
  const seen = items.filter(item => item.count > 0).length;
  const used = tracking && view.used && seen < items.length;
  const query = searchText(view.query.trim());
  const filtered = useMemo(() => items.filter(item => (!used || item.count > 0) && (!topic || topic === item.topic) &&
    (!query || searchText([item.label, item.meaning, item.topic, item.notes].join(" ")).includes(query))), [items, query, topic, used]);
  const pages = Math.ceil(filtered.length / pageSize);
  const page = Math.min(view.page, pages || 1);
  const offset = (page - 1) * pageSize;
  function update(patch: Partial<typeof initial>) {
    const next = { ...view, topic, used, page: 1, entry: "", ...patch };
    views.set(collection, next);
    setView(next);
  }
  if (!items.length) return tracking && <p>After your first conversation, your words will appear here. <Link href="/lessons">Choose a lesson</Link></p>;
  return <>
    <div className="vocabulary-tools justify-between flex-wrap m-[1rem_0_.5rem]">
      <label><Search size={17} aria-hidden />
        <Input type="search" aria-label="Search vocabulary" name="vocabulary" autoComplete="off" placeholder="Search words, meanings or topics…" value={view.query}
          onChange={event => update({ query: event.target.value })} />
      </label>
      {topics.length > 0 && <div className="vocabulary-topic flex w-[min(100%,_14rem)] min-w-0">
        <Select label="Topic" value={topic}
          options={[{ value: "", label: "All topics" }, ...topics.map(value => ({ value, label: value }))]}
          onChange={value => update({ topic: value })} />
      </div>}
      {tracking && seen < items.length && <Button aria-pressed={used} onClick={() => update({ used: !used })}>Used by me · {seen}</Button>}
    </div>
    <div className="vocabulary-labels justify-between flex-wrap text-secondary text-muted py-2 [scroll-margin-top:1rem]" ref={results} tabIndex={-1}>
      <span role="status">{pages > 1 && `${offset + 1}–${Math.min(offset + pageSize, filtered.length)} of `}{filtered.length} {filtered.length === 1 ? "entry" : "entries"}</span>
      {tracking && <span>Conversations</span>}
    </div>
    <ul className="vocabulary-list border border-solid border-line rounded-2xl bg-surface mb-4">
      {filtered.slice(offset, offset + pageSize).map(item => (
        <li key={item.id}>
          <details open={view.entry === item.id}>
            <summary onClick={event => {
              event.preventDefault();
              update({ page, entry: view.entry === item.id ? "" : item.id });
            }}>
              <span><strong lang="de">{item.label}</strong>{item.meaning && <small>{item.meaning}</small>}</span>
              {tracking && <b>{item.count || "—"}</b>}
              <ChevronDown size={16} aria-hidden />
            </summary>
            {item.topic && <p>{item.topic}</p>}
            {item.notes && <p lang="de">{item.notes}</p>}
            {item.conversations.length ? (
              <ol className="vocabulary-matches bg-paper rounded-[.75rem] py-[.3rem] px-4 text-secondary" aria-label="Matching conversations, newest first">
                {item.conversations.map(session => (
                  <li key={session.id}>
                    <time dateTime={session.day}>{date.format(new Date(session.day))}</time>
                    {session.hasReport ?
                      <Link prefetch={false} href={`/session/${session.id}/report#transcript`}>{session.title} <ArrowUpRight size={15} aria-hidden /></Link> :
                      <span>{session.title} · Report unavailable</span>}
                  </li>
                ))}
              </ol>
            ) : <p>{tracking ? "No match in your saved replies yet." : "Usage unavailable."}</p>}
          </details>
        </li>
      ))}
    </ul>
    {!filtered.length && <p>No matches. <Button onClick={() => update(initial)}>Clear filters</Button></p>}
    <Pagination page={page} pages={pages} change={next => {
      update({ page: next });
      results.current?.focus({ preventScroll: true });
      results.current?.scrollIntoView({ block: "start" });
    }} />
  </>;
}
