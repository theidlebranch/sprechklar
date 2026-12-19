"use client";

import { ChevronDown, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Input } from "../components/ui/controls";
import type { GrammarTopic } from "../lib/grammar";
import { ScenarioPicker } from "./lesson-picker";

import type { scenarioProgress } from "./lesson-progress";
type Topic = GrammarTopic & { suggested: boolean; count?: number; progress?: ReturnType<typeof scenarioProgress> };

function normalise(text: string) {
  return text.normalize("NFC").toLocaleLowerCase("de").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function GrammarCatalogue({ topics, level, selected, userId }: {
  userId: string; topics: Topic[]; level: GrammarTopic["level"]; selected?: string;
}) {
  const [search, setSearch] = useState(selected ?? "");
  const query = normalise(search);
  const matches = topics.filter(topic =>
    normalise([topic.id, topic.title, topic.german, topic.group, topic.objective, topic.practice?.point].join(" ")).includes(query));
  const ready = matches.filter(topic => topic.progress);
  const upcoming = matches.filter(topic => !topic.progress);
  const tried = topics.filter(topic => topic.count).length;

  return (
    <section aria-labelledby="grammar-heading">
      <div className="today-heading flex items-center justify-between gap-[.65rem] flex-wrap mb-4">
        <h1 id="grammar-heading">Explore grammar</h1>
        <nav className="grammar-catalogue-levels flex p-[.2rem] bg-wash rounded-[.8rem]" aria-label="Grammar level">
          {["A1", "A2", "B1"].map(id => (
            <Link key={id} href={`/grammar?level=${id}`} aria-current={id === level ? "page" : undefined}>
              {id}
            </Link>
          ))}
        </nav>
      </div>
      <div className="grammar-catalogue-tools flex items-center justify-between flex-wrap gap-3 mb-4 text-muted">
        <p>{topics[0]?.count !== undefined ? `${tried} of ${topics.length} topics practised` : `${topics.length} topics`}</p>
        <label>
          <Search size={16} aria-hidden />
          <Input type="search" aria-label="Search grammar topics" placeholder={`Search ${level} topics`}
            value={search} onChange={event => setSearch(event.target.value)} />
        </label>
      </div>
      {selected && <Link className="inline-block mb-4 text-accent" href={`/grammar?level=${level}`}>Show all {level} topics</Link>}
      {!matches.length && <p role="status">No matching {level} topics. Try another word or level.</p>}
      {Array.from(Map.groupBy(ready, topic => topic.group), ([group, items]) => (
        <details key={group} className="grammar-catalogue-group [border-top:var(--card-border)]" open>
          <summary>{group}<ChevronDown size={17} aria-hidden /></summary>
          <ul className="today-list grid items-start grid-cols-2 gap-4 pb-6">
            {items.map(item => <TopicCard key={item.id} topic={item} userId={userId} />)}
          </ul>
        </details>
      ))}
      {!!upcoming.length && (
        <details className="grammar-catalogue-group [border-top:var(--card-border)]" open={!!query || !ready.length}>
          <summary>Upcoming conversations ({upcoming.length})<ChevronDown size={17} aria-hidden /></summary>
          <p>These topics have examples to explore. Speaking practice is coming later.</p>
          <ul className="today-list grid items-start grid-cols-2 gap-4 pb-6">
            {upcoming.map(item => <TopicCard key={item.id} topic={item} userId={userId} />)}
          </ul>
        </details>
      )}
    </section>
  );
}

function TopicCard({ topic, userId }: { topic: Topic; userId: string }) {
  const { id, title, german, level, practice, count, progress } = topic;
  const heading = <>
    <div className="flex items-baseline gap-3">
      <span className="font-mono text-muted text-sm shrink-0">{id}</span>
      <h3>
        <Link className="grammar-catalogue-title no-underline" prefetch={false}
          href={`/grammar?level=${level}&topic=${id}`}>{title}</Link>
      </h3>
      {progress && count !== undefined && <small className="ml-auto text-muted">{count ? count + "×" : "New"}</small>}
    </div>
    <div className="flex flex-wrap items-center gap-2 mt-1 text-sm text-sage">
      <span lang="de">{german}</span>
      {topic.suggested && <small className="lesson-badge">Suggested for you</small>}
    </div>
    <p className="text-sm text-muted">{practice?.point ?? topic.objective}</p>
  </>;
  if (!progress || !practice) return <li className="lesson-picker card-surface">
    {heading}<p lang="de">{topic.example}</p>
  </li>;
  return <ScenarioPicker title={title} userId={userId} progress={{ ...progress, tracking: count !== undefined }}
    focus={{ id, rule: practice.rule, examples: practice.examples }}>
    {heading}
  </ScenarioPicker>;
}
