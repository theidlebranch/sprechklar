"use client";

import { ArrowRight, BookOpen, CheckCircle2, ChevronDown, Languages, Search } from "lucide-react";
import { PageHeader } from "../components/layout/page-container";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { z } from "zod";
import { Button, Input, StatusMessage } from "../components/ui/controls";
import type { scenarioProgress } from "./lesson-progress";
import { postPractice } from "./practice-request";

export type Topic = {
  id: string;
  number: string;
  group: string;
  title: string;
  goal: string;
  german?: string;
  example?: string;
  objective?: string;
  scenarios: ReturnType<typeof scenarioProgress>["scenarios"];
};

function normalise(text: string) {
  return text.normalize("NFC").toLocaleLowerCase("de").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function completed(topic: Topic) {
  return topic.scenarios.filter(item => item.count).length;
}

export function PracticeBrowser({ topics, level, grammar, selected, tracking }: {
  topics: Topic[]; level: string; grammar: boolean; selected?: string; tracking: boolean;
}) {
  const [search, setSearch] = useState("");
  const [selection, select] = useState(selected);
  const panel = useRef<HTMLElement>(null);
  const query = normalise(search);
  const matches = topics.filter(t => normalise([t.id, t.title, t.german, t.group, t.objective, t.goal].join(" ")).includes(query));
  const current = matches.find(t => t.id === selection) ?? matches.find(t => !completed(t))
    ?? matches.find(t => completed(t) < t.scenarios.length) ?? matches[0];
  const groups = Map.groupBy(matches, topic => topic.group);
  const url = (id: string, mode: boolean) => `/practice?level=${id}${mode ? "&tab=grammar" : ""}`;
  function choose(topic: Topic) {
    select(topic.id);
    window.history.replaceState(null, "", url(level, grammar) + "&topic=" + topic.id);
    if (window.matchMedia("(max-width: 800px)").matches) {
      panel.current?.focus();
      panel.current?.scrollIntoView({ block: "start" });
    }
  }

  return <section aria-labelledby="practice-heading">
    <PageHeader id="practice-heading" title="Practice">
      <div className="library-header flex flex-wrap items-center gap-2">
        <nav aria-label="Practice level">
          {["A1", "A2", "B1"].map(id =>
            <Link key={id} href={url(id, grammar)} aria-current={level === id ? "page" : undefined}>{id}</Link>)}
        </nav>
        <nav aria-label="Practice type">
          <Link href={url(level, false)} aria-current={!grammar ? "page" : undefined}>Lessons</Link>
          <Link href={url(level, true)} aria-current={grammar ? "page" : undefined}>Grammar</Link>
        </nav>
      </div>
    </PageHeader>
    <div className="library-grid grid grid-cols-[1.15fr_1fr] items-start gap-6 max-[800px]:flex max-[800px]:flex-col-reverse max-[800px]:items-stretch">
      <div className="min-w-0 rounded-card bg-surface px-3 [border:var(--card-border)]">
        {grammar && <div className="library-search relative my-3">
          <Search size={16} aria-hidden />
          <Input type="search" aria-label="Search grammar topics" placeholder={`Search ${level} topics`}
            value={search} onChange={event => setSearch(event.target.value)} />
        </div>}
        {!matches.length && <p role="status">No matching {level} topics. Try another word or level.</p>}
        {Array.from(groups, ([group, items]) =>
          <details className="library-group" key={group + query} open={!!query || current?.group === group}>
            <summary>
              <ChevronDown size={16} aria-hidden />
              <span>{!grammar && `${Number(items[0]?.number)}–${Number(items.at(-1)?.number)} · `}{group}</span>
              {tracking && <small>{items.filter(completed).length} of {items.length}</small>}
            </summary>
            {items.map(item =>
              <button key={item.id} aria-pressed={current === item} onClick={() => choose(item)}>
                <span>{item.number}</span>{item.title}
                {tracking && !!item.scenarios.length && <small>{completed(item)}/{item.scenarios.length}</small>}
              </button>)}
          </details>)}
      </div>
      {current && <section className="library-card" aria-labelledby="topic-heading" tabIndex={-1} ref={panel}>
        <ScenarioCard key={current.id} topic={current} {...{ grammar, level, tracking }} />
      </section>}
    </div>
  </section>;
}

function ScenarioCard({ topic, grammar, level, tracking }: {
  topic: Topic; grammar: boolean; level: string; tracking: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const Icon = grammar ? Languages : BookOpen;
  async function start(item: Topic["scenarios"][number]) {
    if (busy) return;
    setBusy(item.id);
    setError("");
    try {
      const session = await postPractice("/api/sessions", {
        unitId: item.unitId, scenarioId: item.id, grammarId: grammar ? topic.id : undefined,
      }, z.object({ id: z.uuid() }));
      router.push("/session/" + session.id);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not start practice.");
      setBusy("");
    }
  }
  return <>
    <div className="library-label text-label font-[650] text-accent gap-2 mb-3.5"><Icon size={17} aria-hidden />{level} · {grammar ? "Grammar" : "Lesson"} {topic.number}</div>
    <h2 id="topic-heading">{topic.title}</h2>
    {topic.german && <p lang="de">{topic.german}</p>}
    <p>{topic.goal}</p>
    {!topic.scenarios.length && <p lang="de">{topic.example}</p>}
    {topic.scenarios.map(item => <div className="library-scenario" key={item.id}>
      <div>{item.title}
        {tracking && <small>{item.count ? <span><CheckCircle2 size={14} aria-hidden /> Practised {item.count}×</span> : "Not practised yet"}</small>}
      </div>
      <Button disabled={!!busy} onClick={() => start(item)}>
        {busy === item.id ? "Starting…" : "Start"} <ArrowRight size={15} aria-hidden />
      </Button>
    </div>)}
    {error && <StatusMessage>{error} <Link href="/settings">Open Settings</Link></StatusMessage>}
  </>;
}
