"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { Button } from "../../components/ui/controls";
import { growthSeries, ranges, formatMinutes, type Summary } from "./progress";
import s from "./progress.module.css";

export function Growth({ daily }: Pick<Summary, "daily">) {
  const [period, setPeriod] = useState<typeof ranges[number]>(7);
  const [mode, setMode] = useState<"count" | "reused">("count");
  const [index, setIndex] = useState<number | null>(null);
  const { points, gained, total } = growthSeries(daily, period, mode);
  const current = points[index ?? period - 1]!;
  const path = points.map(p => p.x + "," + p.y).join(" ");
  return (
    <section aria-labelledby="growth">
      <div className={s.row}>
        <h2 id="growth">Vocabulary growth</h2>
        <div className={s.ranges} role="group" aria-label="Chart period">
          {ranges.map(n => (
            <Button key={n} aria-label={n + " days"} aria-pressed={period === n}
              onClick={() => { setPeriod(n); setIndex(null); }}>{n}D</Button>
          ))}
        </div>
      </div>
      <div className={s.modes} role="group" aria-label="Word form usage">
        <Button aria-pressed={mode === "count"} onClick={() => { setMode("count"); setIndex(null); }}>All forms</Button>
        <Button aria-pressed={mode === "reused"} onClick={() => { setMode("reused"); setIndex(null); }}>Used in 2+ conversations</Button>
      </div>
      <div aria-live="polite">
        <p className={s.total}><span>{total}</span> {mode === "count" ? "distinct word forms" : "reused word forms"}</p>
        <p className={s.gain}>{gained > 0 && <ArrowUpRight size={16} aria-hidden />}{gained} {mode === "count" ? "new" : "first reused"} in the last {period} days</p>
        <p className={s.caption}>{mode === "count" ?
          <>Each spelling counts once. <i lang="de">Gehe</i> and <i lang="de">ging</i> are two forms of <i lang="de">gehen</i>.</> :
          "A form counts here once you use it in a second conversation. Reuse alone doesn’t prove mastery."}</p>
      </div>
      <div className={s.plot}>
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
        <span className={s.dot} style={{ left: current.x + "%", top: current.y + "%" }} />
        {index !== null && <span className={s.tooltip} aria-hidden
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
      <div aria-hidden className={s.ticks}>
        {[0, 0.25, 0.5, 0.75, 1].map(f => <span key={f}>{points[Math.round(f * (period - 1))]!.date}</span>)}
      </div>
    </section>
  );
}

export function Essentials({ groups }: Pick<Summary, "groups">) {
  return (
    <section aria-labelledby="essentials">
      <h2 id="essentials">Essential expressions</h2>
      <p className={s.caption}>A fixed list of {groups.reduce((sum, group) => sum + group.items.length, 0)} everyday phrases. Open a group to see how often you’ve used them.</p>
      <div className={s.strip} aria-hidden>
        {groups.map(item => <span key={item.title} hidden={!item.items.length} style={{ flex: item.items.length }} />)}
      </div>
      <div className={s.list}>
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
      <Link className={s.browse} href="/vocabulary">Explore vocabulary →</Link>
    </section>
  );
}

const movement = new Map([["ArrowUp", -1], ["ArrowDown", 1], ["ArrowLeft", -7], ["ArrowRight", 7]]);

function describeDay(day: Summary["days"][number]) {
  const count = day.sessions.length;
  return day.label + " " + day.key.slice(0, 4) + " · " + count + (count === 1 ? " session" : " sessions");
}

export function Activity({ days }: Pick<Summary, "days">) {
  const [picked, setPicked] = useState<string | null>(null);
  const latest = days.findLast(day => day.sessions.length) ?? days.at(-1)!;
  const selected = days.find(day => day.key === picked) ?? latest;
  const active = days.filter(day => day.sessions.length > 0).length;
  return (
    <section className={s.activity} aria-labelledby="activity">
      <div className={s.row}>
        <h2 id="activity">Practice activity</h2>
        <p>{active} active {active === 1 ? "day" : "days"} · {days[0]!.label} – {days.at(-1)!.label}</p>
      </div>
      <div className={s.calendar}>
        <div className={s.dayLabels} aria-hidden><span>Mon</span><span>Wed</span><span>Fri</span><span>Sun</span></div>
        <div className={s.scroll}>
          <div className={s.grid} role="group" aria-label="Daily practice, use arrows to explore">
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
      <div className={s.row}>
        <p aria-live="polite">{describeDay(selected)}</p>
        <div className={s.key}>Less{[0, 1, 2, 3].map(n => <i key={n} data-count={n} />)}More</div>
      </div>
      {selected.sessions.length > 0 && (
        <ul className={s.sessions} aria-label="Sessions on selected date">
          {selected.sessions.map(session => (
            <li key={session.id}>
              {session.hasReport || session.transcriptDeleted ?
                <Link href={`/session/${session.id}/report`}>{session.title}{session.transcriptDeleted && " · Transcript deleted"} →</Link> :
                <span>{session.title} · Report unavailable</span>}
              <small>{formatMinutes(session.minutes)} min</small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
