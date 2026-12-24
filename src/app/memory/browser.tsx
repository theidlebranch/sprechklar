"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight, BadgeCheck, Brain, ChevronRight, CircleHelp, CircleCheck, PencilLine, MessagesSquare, Target, TrendingUp } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../../components/ui/tooltip";
import { Forget } from "../settings/memory/forget";
import type { memoryBand } from "./band";
import type { progression } from "../../lib/learning-progress";
import styles from "./browser.module.css";

const filters = [
  { label: "Struggling", icon: Target, empty: "No patterns need extra practice right now." },
  { label: "Improving", icon: TrendingUp, empty: "Patterns appear here as you start using them independently." },
  { label: "Solid", icon: BadgeCheck, empty: "Patterns appear here after consistent independent use across conversations." },
] as const;

export type MemoryItem = {
  id: string;
  title: string;
  band: ReturnType<typeof memoryBand>;
  date: string;
  counts: ReturnType<typeof progression>["counts"];
  evidence: string;
  better?: string;
  outcome: keyof MemoryItem["counts"];
  explanation?: string;
  href?: string;
  examples: {
    title: string; date: string; outcome: MemoryItem["outcome"]; href: string;
    evidence: string; better?: string;
  }[];
};

export function MemoryBrowser({ items }: { items: MemoryItem[] }) {
  const detail = useRef<HTMLElement>(null);
  const groups = Map.groupBy(items, item => item.band);
  const [filter, setFilter] = useState<MemoryItem["band"]>();
  const [selection, select] = useState<string>();
  const active = filters.find(f => f.label === filter) ?? filters.find(f => groups.has(f.label)) ?? filters[0];
  const visible = groups.get(active.label) ?? [];
  const current = visible.find(item => item.id === selection) ?? visible[0];

  return <div className={styles.browser} data-band={active.label}>
    <div role="group" aria-label="Pattern status" className={styles.filters}>
      {filters.map(({ label, icon: Icon }) =>
        <button key={label} data-band={label} aria-pressed={label === active.label}
          onClick={() => { setFilter(label); select(undefined); }}>
          <Icon size={18} aria-hidden />{label}<span>{groups.get(label)?.length ?? 0}</span>
        </button>)}
    </div>
    {!current ? <div className={styles.empty} role="status">
      <Brain size={30} aria-hidden />
      {items.length ? active.empty : <>
        <h2>No patterns saved yet</h2>
        <p>After a conversation, your report can add corrections and examples of German you used.</p>
        <Link href="/practice">Choose a conversation →</Link>
      </>}
    </div> : <div className={styles.grid}>
      <div className={styles.list}>
        {visible.map(item => <button key={item.id} aria-pressed={current === item}
          onClick={() => {
            select(item.id);
            if (window.matchMedia("(max-width: 800px)").matches) {
              detail.current?.focus({ preventScroll: true });
              detail.current?.scrollIntoView({ block: "start" });
            }
          }}>
          <span><strong>{item.title}</strong><span lang="de">{item.better ?? item.evidence}</span></span>
          <ChevronRight size={17} aria-hidden />
        </button>)}
      </div>
      <section ref={detail} tabIndex={-1} aria-labelledby="memory-title" className={styles.card}>
        <h2 id="memory-title">{current.title}</h2>
        <div className={styles.example}>
          {current.better && <del lang="de">{current.evidence}</del>}
          <strong lang="de">{current.better ?? current.evidence}</strong>
          {current.outcome === "mistake" && !current.better && <small>Original wording · See the report for feedback.</small>}
          {current.explanation && <p>{current.explanation}</p>}
        </div>
        {current.href && <Link className={styles.practice} href={current.href}>Practise this topic <ArrowRight size={16} aria-hidden /></Link>}
        <PatternExamples key={current.id} item={current} />
        <div className={styles.forget}><Forget key={current.id} pattern={current.id} /></div>
      </section>
    </div>}
  </div>;
}

const outcomes = [
  { id: "mistake", label: "Needed a correction", icon: PencilLine,
    help: "Your report flagged this pattern in something you said or wrote." },
  { id: "independent", label: "Used on your own", icon: CircleCheck,
    help: "You used it correctly without your partner giving you the wording in their previous message." },
  { id: "prompted", label: "Used with help", icon: MessagesSquare,
    help: "You used it correctly after your partner supplied the form or phrase in their previous message." },
] as const;

function PatternExamples({ item }: { item: MemoryItem }) {
  const [expanded, setExpanded] = useState<MemoryItem["outcome"]>();
  const total = Object.values(item.counts).reduce((sum, n) => sum + n, 0);
  return <TooltipProvider>
    <h3>How you used this pattern</h3>
    <p className={styles.summary}>{total} saved {total === 1 ? "example" : "examples"} across your conversations</p>
    {outcomes.map(({ id, label, icon: Icon, help }) => {
      const count = item.counts[id];
      const open = expanded === id;
      const examples = item.examples.filter(row => row.outcome === id);
      return <div key={id} className={styles.outcome}>
        <div className={styles.row}>
          <Icon aria-hidden size={16} className={styles[id]} />
          <button type="button" className={styles.toggle} disabled={!count}
            aria-expanded={count ? open : undefined} onClick={() => setExpanded(open ? undefined : id)}>
            {label}<strong>{count}</strong>
            <ChevronRight size={15} aria-hidden />
          </button>
          <Help label={label} text={help} />
        </div>
        {open && <div className={styles.examples}>
          {count > examples.length && <small>Latest {examples.length} of {count}</small>}
          {examples.map((row, i) => <Link className={styles.report} key={i} href={row.href}>
            <span><span lang="de">{row.better && <><del>{row.evidence}</del> → </>}{row.better ?? row.evidence}</span>
              <small>{row.title} · {row.date}</small></span><ArrowRight size={15} aria-hidden />
          </Link>)}
        </div>}
      </div>;
    })}
  </TooltipProvider>;
}

function Help({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false);
  return <Tooltip open={open} onOpenChange={setOpen}>
    <TooltipTrigger type="button" className={styles.help} aria-label={`What does “${label}” mean?`}
      onClick={event => { event.preventDefault(); setOpen(true); }}>
      <CircleHelp size={16} aria-hidden />
    </TooltipTrigger>
    <TooltipContent sideOffset={5} collisionPadding={12}>{text}</TooltipContent>
  </Tooltip>;
}
