"use client";

import { ChevronDown, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, Input, InputGroup, Select } from "../components/ui/controls";
import type { GrammarTopic } from "../lib/grammar";
import { useStartPractice } from "./lesson-picker";

type Choice = { id: string; unitId: string; title: string };
type Topic = GrammarTopic & { suggested: boolean; count?: number; choices: Choice[] };

function normalise(text: string) {
  return text.normalize("NFC").toLocaleLowerCase("de").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function GrammarCatalogue({ topics, level, selected }: {
  topics: Topic[]; level: GrammarTopic["level"]; selected?: string;
}) {
  const [search, setSearch] = useState(selected ?? "");
  const query = normalise(search);
  const matches = topics.filter(topic =>
    normalise([topic.id, topic.title, topic.german, topic.group, topic.objective, topic.practice?.point].join(" ")).includes(query));
  const ready = matches.filter(topic => topic.choices.length);
  const upcoming = matches.filter(topic => !topic.choices.length);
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
          <ul className="today-list grid grid-cols-[repeat(2,_minmax(0,_1fr))] gap-4 pb-6">
            {items.map(item => <TopicCard key={item.id} topic={item} />)}
          </ul>
        </details>
      ))}
      {!!upcoming.length && (
        <details className="grammar-catalogue-group [border-top:var(--card-border)]" open={!!query || !ready.length}>
          <summary>Upcoming conversations ({upcoming.length})<ChevronDown size={17} aria-hidden /></summary>
          <p>These topics have examples to explore. Speaking practice is coming later.</p>
          <ul className="today-list grid grid-cols-[repeat(2,_minmax(0,_1fr))] gap-4 pb-6">
            {upcoming.map(item => <TopicCard key={item.id} topic={item} />)}
          </ul>
        </details>
      )}
    </section>
  );
}

function TopicCard({ topic }: { topic: Topic }) {
  const { id, title, german, level, practice, count, choices } = topic;
  return (
    <li className="today-lesson flex flex-col justify-between items-stretch gap-[1.1rem] p-[clamp(1.05rem,_2vw,_1.45rem)] rounded-[1.05rem] bg-surface border border-solid border-line">
      <div className="today-description">
        <div className="flex items-center flex-wrap gap-y-[.55rem] gap-x-4 justify-between">
          <h3>
            <span aria-hidden>{id}</span>
            <Link className="grammar-catalogue-title no-underline" prefetch={false} href={`/grammar?level=${level}&topic=${id}`}>{title}</Link>
          </h3>
          {!!choices.length && count !== undefined && (
            <small className="today-coverage" data-tried={count > 0}>{count ? `${count}×` : "New"}</small>
          )}
        </div>
        {topic.suggested && <small>Suggested for you</small>}
        <p className="grammar-catalogue-german" lang="de">{german}</p>
        <p>{practice?.point ?? topic.objective}</p>
        {practice ? (
          <details className="grammar-catalogue-rule mt-[.8rem] text-[.9rem]">
            <summary>Rule and examples</summary>
            <p>{practice.rule}</p>
            {practice.examples.map(example => <p lang="de" key={example}>{example}</p>)}
          </details>
        ) : <p lang="de">{topic.example}</p>}
      </div>
      {choices[0] && <GrammarStart topic={topic} initial={choices[0]} />}
    </li>
  );
}

function GrammarStart({ topic, initial }: { topic: Topic; initial: Choice }) {
  const [selected, setSelected] = useState(initial.id);
  const choice = topic.choices.find(item => item.id === selected) ?? initial;
  const { busy, start, message, targets } = useStartPractice({ unitId: choice.unitId, scenarioId: choice.id, grammarId: topic.id });
  return (
    <form onSubmit={event => { event.preventDefault(); void start(); }}>
      {targets.field}
      <InputGroup label={topic.title}>
        <Select label={`Scenario for ${topic.title}`} value={choice.id} disabled={busy} onChange={setSelected}
          options={topic.choices.map(item => ({ value: item.id, label: item.title }))} />
        <Button type="submit" disabled={busy || targets.invalid}>{busy ? "Starting…" : "Start"}</Button>
      </InputGroup>
      {message}
    </form>
  );
}
