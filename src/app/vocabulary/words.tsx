"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Plus, Volume2 } from "lucide-react";
import { z } from "zod";
import { Button, IconButton, Input, StatusMessage } from "../../components/ui/controls";
import { Card, Chip } from "../../components/ui/foundations";
import { tokens } from "../../lib/essentials";
import { PersonalWord, wordLimit } from "../../lib/schemas/manual-targets";
import type { library } from "../../server/vocabulary";
import { postPractice } from "../practice-request";
import { Pagination } from "./pagination";
import { Practice } from "./practice";
import "./words.css";

type Item = ReturnType<typeof library>[number];
const filters = ["All", "Not used yet", "Used"];
const colours = ["new", "tried", "beaten", "confident"];
const normal = (text: string) => tokens(text).join(" ");
const personalPageSize = 15;

function AddWord({ close }: { close: () => void }) {
  const router = useRouter();
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(false);
  return <form className="flex gap-2 flex-wrap" onSubmit={async event => {
    event.preventDefault();
    const parsed = PersonalWord.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) return fail(parsed.error.issues[0]!.message);
    setBusy(true);
    try {
      await postPractice("/api/words", parsed.data, z.object({ ok: z.literal(true) }));
      router.refresh();
      close();
    } catch (reason) {
      fail(reason instanceof Error ? reason.message : "Could not save your word.");
      setBusy(false);
    }
  }}>
    <Input name="label" lang="de" aria-label="German" placeholder="German word or phrase" required />
    <Input name="meaning" aria-label="Meaning" placeholder="Meaning (optional)" />
    <Button type="submit" disabled={busy}>Save word</Button>
    {error && <StatusMessage>{error}</StatusMessage>}
  </form>;
}

function Replay({ label }: { label: string }) {
  const [error, fail] = useState(false);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  return <>
    <IconButton label={"Replay " + label} onClick={() => {
      fail(false);
      try {
        const voice = new SpeechSynthesisUtterance(label);
        voice.lang = "de-DE";
        voice.onerror = event => fail(!["canceled", "interrupted"].includes(event.error));
        speechSynthesis.cancel();
        speechSynthesis.speak(voice);
      } catch { fail(true); }
    }}><Volume2 size={16} /></IconButton>
    {error && <StatusMessage>Replay unavailable in this browser.</StatusMessage>}
  </>;
}

function Entry({ item, tracking, personal, selected, toggle, topic }: {
  item: Item; tracking: boolean; personal: boolean; selected: string[]; toggle: () => void; topic: string;
}) {
  const [open, expand] = useState(false);
  const [practice, start] = useState(false);
  const { count, label, meaning, conversations } = item;
  const status = !count ? "Not used yet" : count + (count === 1 ? " conversation" : " conversations");
  const checked = selected.includes(label);
  return <div className="word-entry" onKeyDown={event => {
    if (event.key !== "Escape") return;
    if (practice) start(false);
    else expand(false);
  }}>
    <div className="word-line">
      {personal && <input type="checkbox" aria-label={"Select " + label} checked={checked}
        disabled={!checked && (selected.length >= wordLimit || !PersonalWord.safeParse({ label, meaning }).success)}
        onChange={toggle} />}
      {!personal && tracking && <span role="img" aria-label={status} title={status} className="word-dot"
        style={{ color: "var(--state-" + colours[Math.min(count, 3)] + ")", background: count ? "currentColor" : undefined }} />}
      <button className="word-name" aria-expanded={open} onClick={() => expand(!open)}>
        <span><strong lang="de">{label}</strong>{personal && <small>{item.source}</small>}</span>
        {meaning && <span className="text-muted">{meaning}</span>}
      </button>
      {personal ? <small>{count} {count === 1 ? "conversation" : "conversations"}</small> : <Replay label={label} />}
      <button aria-label={"Details for " + label} aria-expanded={open} onClick={() => expand(!open)}><ChevronDown size={16} /></button>
    </div>
    {open && <div className="word-detail">
      {item.example && <p lang="de">{item.example}</p>}
      {tracking && <small>{count ? status : "Try this in your next conversation."}</small>}
      {conversations.map(session => <div key={session.id} className="flex justify-between gap-2">
        {session.hasReport ? <Link prefetch={false} href={"/session/" + session.id + "/report#transcript"}>{session.title} ↗</Link> : session.title}
        <small>{session.day}</small>
      </div>)}
      {!personal && <div><Button aria-expanded={practice} onClick={() => start(!practice)}>Practise this</Button></div>}
      {practice && <Practice targets={[label]} topic={topic} suggestions={[]} />}
    </div>}
  </div>;
}

export function Words({ personal, items, groups, tracking }: {
  personal: boolean; items: Item[]; groups: Record<string, string[]>; tracking: boolean;
}) {
  const [query, search] = useState("");
  const [filter, choose] = useState("All");
  const [adding, add] = useState(false);
  const [selected, select] = useState<string[]>([]);
  const [practice, start] = useState(false);
  const [requestedPage, setPage] = useState(1);
  const results = useRef<HTMLDivElement>(null);
  const term = normal(query);
  const matches = items.filter(item => normal(item.label + " " + item.meaning).includes(term)
    && (filter === "All" || (filter === "Used") === !!item.count));
  const pages = Math.ceil(matches.length / personalPageSize);
  const page = Math.min(requestedPage, pages || 1);
  const offset = (page - 1) * personalPageSize;
  const row = (item: Item, topic = "") => <Entry topic={topic} key={item.id} {...{ item, tracking, personal, selected }} toggle={() => {
    start(false);
    select(selected.includes(item.label) ? selected.filter(word => word !== item.label) : [...selected, item.label]);
  }} />;
  return <div className="words grid gap-3 mt-4" onKeyDown={event => {
    if (event.key === "Escape") { start(false); add(false); }
  }}>
    <div className="word-tools">
      <Input type="search" aria-label="Search words" autoComplete="off" placeholder={personal ? "Search my words" : "Search German or English"}
        value={query} onChange={event => { search(event.target.value); setPage(1); }} />
      {personal ? tracking && <Button aria-expanded={adding} onClick={() => add(!adding)}><Plus size={15} />Add a word</Button>
        : tracking && <div className="flex gap-1">{filters.map(value =>
          <Chip key={value} aria-pressed={filter === value} onClick={() => choose(value)}>{value}</Chip>)}</div>}
    </div>
    {!personal && tracking && <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted" aria-label="Usage by conversation">
      {["Not used yet", "1 conversation", "2 conversations", "3+ conversations"].map((label, index) =>
        <span key={label} className="inline-flex items-center gap-1.5">
          <span aria-hidden className="word-dot" style={{color: "var(--state-" + colours[index] + ")", background: index ? "currentColor" : undefined}} />
          {label}
        </span>)}
    </div>}
    {adding && <AddWord close={() => { add(false); search(""); setPage(1); }} />}
    {personal && tracking && <Card className="word-card">
      <div className="word-batch scroll-mt-4" ref={results} tabIndex={-1}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <small>{items.filter(item => item.count > 0).length} used in conversations · {selected.length} of {wordLimit} selected</small>
          <Button disabled={!selected.length} aria-expanded={practice} onClick={() => start(!practice)}>Practise these words</Button>
        </div>
        {practice && <Practice targets={selected} topic="Plans for the weekend" suggestions={items.map(item => item.label)} />}
      </div>
      {matches.slice(offset, offset + personalPageSize).map(item => row(item))}
    </Card>}
    {personal && tracking && <Pagination page={page} pages={pages} change={next => {
      setPage(next);
      results.current?.focus({ preventScroll: true });
      results.current?.scrollIntoView({ block: "start" });
    }} />}
    {!personal && Object.entries(groups).map(([name, labels], index) => {
      const rows = labels.flatMap(label => matches.filter(item => item.label === label));
      if (!rows.length) return null;
      const used = items.filter(item => labels.includes(item.label) && item.count).length;
      return <details className="card-surface" key={name + filter + query} open={index === 0 || !!query || filter !== "All"}>
        <summary><strong>{name}</strong>{tracking && <small>{used} of {labels.length} used</small>}<ChevronDown size={16} /></summary>
        {rows.map(item => row(item, name))}
      </details>;
    })}
    {!matches.length && tracking && <p>{items.length ? "No matching words. Try another search or filter." : "Add a word or try a conversation to get started."}</p>}
  </div>;
}
