"use client";

import { ChevronDown, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, Input, InputGroup, Select } from "../components/ui/controls";
import type { GrammarTopic } from "../lib/grammar";
import { useStartPractice } from "./lesson-picker";
import styles from "./grammar-catalogue.module.css";
import today from "./today.module.css";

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
      <div className={today.heading}>
        <h2 id="grammar-heading">Explore grammar</h2>
        <nav className={styles.levels} aria-label="Grammar level">
          {["A1", "A2", "B1"].map(id => (
            <Link key={id} href={`/?tab=grammar&level=${id}#lessons`} aria-current={id === level ? "page" : undefined}>
              {id}
            </Link>
          ))}
        </nav>
      </div>
      <div className={styles.tools}>
        <p>{topics[0]?.count !== undefined ? `${tried} of ${topics.length} topics practised` : `${topics.length} topics`}</p>
        <label>
          <Search size={16} aria-hidden />
          <Input type="search" aria-label="Search grammar topics" placeholder={`Search ${level} topics`}
            value={search} onChange={event => setSearch(event.target.value)} />
        </label>
      </div>
      {selected && <Link className={styles.all} href={`/?tab=grammar&level=${level}#lessons`}>Show all {level} topics</Link>}
      {!matches.length && <p role="status">No matching {level} topics. Try another word or level.</p>}
      {Array.from(Map.groupBy(ready, topic => topic.group), ([group, items]) => (
        <details key={group} className={styles.group} open>
          <summary>{group}<ChevronDown size={17} aria-hidden /></summary>
          <ul className={today.list}>
            {items.map(item => <TopicCard key={item.id} topic={item} />)}
          </ul>
        </details>
      ))}
      {!!upcoming.length && (
        <details className={styles.group} open={!!query || !ready.length}>
          <summary>Upcoming conversations ({upcoming.length})<ChevronDown size={17} aria-hidden /></summary>
          <p>These topics have examples to explore. Speaking practice is coming later.</p>
          <ul className={today.list}>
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
    <li className={today.lesson}>
      <div className={today.description}>
        <div className={today.lessonHeading}>
          <h3>
            <span aria-hidden>{id}</span>
            <Link className={styles.title} prefetch={false} href={`/?tab=grammar&level=${level}&topic=${id}#lessons`}>{title}</Link>
          </h3>
          {!!choices.length && count !== undefined && (
            <small className={today.coverage} data-tried={count > 0}>{count ? `${count}×` : "New"}</small>
          )}
        </div>
        {topic.suggested && <small>Suggested for you</small>}
        <p className={styles.german} lang="de">{german}</p>
        <p>{practice?.point ?? topic.objective}</p>
        {practice ? (
          <details className={styles.rule}>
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
