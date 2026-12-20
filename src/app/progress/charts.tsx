"use client";

import Link from "next/link";
import { Practice } from "../vocabulary/practice";
import { useState } from "react";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { Button } from "../../components/ui/controls";
import { growthSeries, ranges, formatMinutes, type Summary } from "./progress";

export function Growth({ daily }: Pick<Summary, "daily">) {
  const [period, setPeriod] = useState<typeof ranges[number]>(7);
  const [mode, setMode] = useState<"count" | "reused">("count");
  const [index, setIndex] = useState<number | null>(null);
  const { points, gained, total } = growthSeries(daily, period, mode);
  const current = points[index ?? period - 1]!;
  const path = points.map(p => p.x + "," + p.y).join(" ");
  return (
    <section aria-labelledby="growth">
      <div className="progress-row flex items-center justify-between gap-[.6rem] flex-wrap">
        <h2 id="growth">Vocabulary growth</h2>
        <div className="progress-ranges bg-wash rounded-[.65rem] p-[.2rem] flex gap-[.1rem]" role="group" aria-label="Chart period">
          {ranges.map(n => (
            <Button key={n} aria-label={n + " days"} aria-pressed={period === n}
              onClick={() => { setPeriod(n); setIndex(null); }}>{n}D</Button>
          ))}
        </div>
      </div>
      <div className="progress-modes flex flex-wrap gap-y-[.35rem] gap-x-[.85rem] mt-[.8rem]" role="group" aria-label="Word form usage">
        <Button aria-pressed={mode === "count"} onClick={() => { setMode("count"); setIndex(null); }}>All forms</Button>
        <Button aria-pressed={mode === "reused"} onClick={() => { setMode("reused"); setIndex(null); }}>Used in 2+ conversations</Button>
      </div>
      <p className="growth-readout" aria-live="polite">
        <strong>{total} {mode === "count" ? "words" : "reused forms"}</strong>
        <span className="text-sage inline-flex items-center">{gained > 0 && <ArrowUpRight size={14} aria-hidden/>}{gained} new in {period} days</span>
      </p>
      {mode === "reused" && <small>Reuse alone doesn’t prove mastery.</small>}
      <div className="progress-plot flex-1 text-accent m-[1.25rem_.22rem_.7rem] min-h-32 max-h-56 relative [background:linear-gradient(var(--line)_1px,_transparent_1px)_0_0/100%_33.333%] [border-bottom:var(--card-border)]">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="wash" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".22" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={`0,100 ${path} 100,100`} fill="url(#wash)" />
          <polyline points={path} fill="none" stroke="currentColor" strokeWidth="2.5"
            vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
        <span className="absolute w-[.9rem] h-[.9rem] bg-accent [border:2px_solid_var(--surface)] rounded-full [transform:translate(-50%,_-50%)] [box-shadow:0_0_0_4px_color-mix(in_srgb,_var(--accent)_15%,_transparent)]" style={{ left: current.x + "%", top: current.y + "%" }} />
        {index !== null && <span className="absolute [transform:translate(-50%,_calc(-100%_-_.8rem))] py-[.3rem] px-[.6rem] bg-ink text-surface text-secondary rounded-[.4rem] whitespace-nowrap" aria-hidden
          style={{ left: `clamp(4rem, ${current.x}%, 100% - 4rem)`, top: current.y + "%" }}>
          {current.date} · {current.count} (+{current.added})
        </span>}
        <input type="range" min={0} max={period - 1} value={index ?? period - 1} aria-label="Explore daily growth"
          aria-valuetext={current.date + ", " + current.count + (mode === "count" ? " word forms" : " reused word forms") + ", gained " + current.added}
          onChange={event => setIndex(event.target.valueAsNumber)}
          onPointerMove={event => {
            const { left, width } = event.currentTarget.getBoundingClientRect();
            setIndex(Math.max(0, Math.min(period - 1, Math.round((event.clientX - left) / width * (period - 1)))));
          }}
          onFocus={() => setIndex(period - 1)} onBlur={() => setIndex(null)}
          onPointerLeave={event => { if (!event.currentTarget.matches(":focus-visible")) setIndex(null); }}
        />
      </div>
      <div aria-hidden className="flex items-center justify-between gap-[.6rem] flex-wrap text-secondary text-muted gap-[.1rem]">
        {[0, 0.25, 0.5, 0.75, 1].map(f => <span key={f}>{points[Math.round(f * (period - 1))]!.date}</span>)}
      </div>
    </section>
  );
}

export function Essentials({ groups, used, choices, topic, suggestions, level }: Pick<Summary, "groups" | "used"> & {
  choices: {label:string; meaning:string}[]; topic:string; suggestions:string[]; level?:string;
}) {
  const [selected, select] = useState("");
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  return (
    <section aria-labelledby="essentials" onKeyDown={event => {
      if (event.key === "Escape" && selected) {
        event.currentTarget.querySelector<HTMLButtonElement>(".phrase [aria-expanded=true]")?.focus({preventScroll:true});
        select("");
      }
    }}>
      <div className="flex justify-between items-center flex-wrap gap-2">
        <h2 id="essentials">Your toolkit: {used} of {total} used</h2>
        <Link className="text-muted" href="/vocabulary">Words ↗</Link>
      </div>
      <p className="text-muted my-2">{choices.length ? "Still to try" : "You’ve used every phrase."}</p>
      {choices.map(({label,meaning}) => <div key={label}>
        <div className="phrase">
          <strong lang="de">{label}</strong><span>{meaning}</span>
          <Button aria-expanded={selected === label} onClick={() => select(selected === label ? "" : label)}>Practise</Button>
        </div>
        {selected === label && <Practice targets={[label]} topic={topic} suggestions={suggestions} initialLevel={level}/>}
      </div>)}
      <details className="all-phrases">
        <summary>All {total} phrases</summary>
      <div className="progress-list m-[0_-.5rem_.75rem]">
        {groups.map(group => (
          <details key={group.title} name="usage">
            <summary><span />{group.title}<b>{group.items.length}</b><ChevronRight size={15} aria-hidden /></summary>
            {group.items.length ?
              <ul>
                {group.items.map(item => (
                  <li key={item.label}>
                    <span lang="de">{item.label}</span>
                    <small>{item.meaning}</small>
                    <small lang="de">{item.example}</small>
                    {item.count > 0 && <small>{item.count} {item.count === 1 ? "conversation" : "conversations"}
                      {item.last && <> · {item.last.uncued} without a cue · Last used {item.last.day}
                        {item.last.kind === "echo" ? " after your partner" : item.last.kind === "corrected" ? " with a correction" : ""}
                      </>}
                    </small>}
                  </li>
                ))}
              </ul>
              : <p>No expressions in this group yet.</p>}
          </details>
        ))}
      </div>
      </details>
    </section>
  );
}

const movement = new Map([["ArrowUp", -1], ["ArrowDown", 1], ["ArrowLeft", -7], ["ArrowRight", 7]]);

function describeDay(day: Summary["days"][number]) {
  const count = day.sessions.length;
  return day.label + " " + day.key.slice(0, 4) + " · " + count + (count === 1 ? " session" : " sessions") + " · " + formatMinutes(day.sessions.reduce((n,s) => n+s.minutes, 0)) + " min";
}

export function Activity({ days }: Pick<Summary, "days">) {
  const [picked, setPicked] = useState<string | null>(null);
  const latest = days.findLast(day => day.sessions.length) ?? days.at(-1)!;
  const selected = days.find(day => day.key === picked) ?? latest;
  const single = selected.sessions.length === 1 ? selected.sessions[0] : undefined;
  const active = days.filter(day => day.sessions.length > 0).length;
  return (
    <section className="progress-activity [grid-column:1_/_-1]" aria-labelledby="activity">
      <div className="progress-row flex items-center justify-between gap-[.6rem] flex-wrap">
        <h2 id="activity">Practice activity</h2>
        <p>{active} active {active === 1 ? "day" : "days"} · {days[0]!.label} – {days.at(-1)!.label}</p>
      </div>
      <div className="text-secondary text-muted flex gap-[.8rem] m-[1.2rem_0_.6rem]">
        <div className="flex flex-col justify-between p-[1.7rem_0_.65rem]" aria-hidden><span>Mon</span><span>Wed</span><span>Fri</span><span>Sun</span></div>
        <div className="flex-1 min-w-0 overflow-x-auto [direction:rtl]">
          <div className="progress-grid [direction:ltr] grid grid-rows-[repeat(7,_1.5rem)] [grid-auto-flow:column] [grid-auto-columns:minmax(1.5rem,_1fr)] p-[1.5rem_0_.5rem] w-[max(60rem,_100%)]" role="group" aria-label="Daily practice, use arrows to explore">
            {days.map((day, i) => (
              <button key={day.key} aria-label={describeDay(day)} title={describeDay(day)}
                tabIndex={day === selected ? 0 : -1} aria-pressed={day === selected}
                onClick={() => setPicked(day.key)} onFocus={() => setPicked(day.key)}
                onKeyDown={event => {
                  const delta = movement.get(event.key);
                  if (!delta) return;
                  event.preventDefault();
                  const next = event.currentTarget.parentElement?.children[i + delta];
                  if (next instanceof HTMLButtonElement) next.focus();
                }}>
                {day.month && <span aria-hidden>{day.month}</span>}
                <i data-count={Math.min(day.sessions.length, 3)} />
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="progress-row flex items-center justify-between gap-[.6rem] flex-wrap">
        <p aria-live="polite">{describeDay(selected)} {single && (single.hasReport || single.transcriptDeleted ?
          <Link className="ml-2" href={`/session/${single.id}/report`}>{single.title}{single.transcriptDeleted && " · Transcript deleted"} →</Link> :
          <span>{single.title} · Report unavailable</span>)}</p>
        <div className="progress-key flex items-center justify-between gap-[.6rem] flex-wrap text-secondary text-muted gap-[.28rem]">Less{[0, 1, 2, 3].map(n => <i key={n} data-count={n} />)}More</div>
      </div>
      {selected.sessions.length > 1 && <details key={selected.key} className="mt-1">
        <summary className="cursor-pointer">View reports</summary>
        <ul className="progress-sessions mt-4" aria-label="Sessions on selected date">
          {selected.sessions.map(session => (
            <li key={session.id}>
              {session.hasReport || session.transcriptDeleted ?
                <Link href={`/session/${session.id}/report`}>{session.title}{session.transcriptDeleted && " · Transcript deleted"} →</Link> :
                <span>{session.title} · Report unavailable</span>}
              <small>{formatMinutes(session.minutes)} min</small>
            </li>
          ))}
        </ul>
      </details>}
    </section>
  );
}
