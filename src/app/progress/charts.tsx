"use client";

import Link from "next/link";
import { useState } from "react";
import { formatMinutes, type Summary } from "./progress";
import { dailyCurve } from "../usage/curve";
import { dailyPlot, type speakingDetails } from "./speaking";

type Details = ReturnType<typeof speakingDetails>;
type Metric = Details["metrics"][number];
const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
function reading(metric: Metric, point = metric.points.findLast(p => p.value !== null)) {
  return point?.value != null ? Number(point.value.toFixed(2)) + metric.unit : "—";
}

export function Speaking({metrics, note}: Details) {
  const [selected, select] = useState(0);
  const metric = metrics[selected]!;
  return <section className="speaking">
    <p className="text-muted">Last {metric.points.length} days · Each number shows the latest recorded value.</p>
    <div className="metric-options" role="group" aria-label="Speaking trends">
      {metrics.map((item,i) => <button key={item.title} aria-pressed={i === selected} onClick={() => select(i)}>
        {item.title}<strong>{reading(item)}</strong>
      </button>)}
    </div>
    <Trend key={metric.title} metric={metric}/>
    {note && <p className="speaking-note">{note}</p>}
    <Link href="/memory">See your mistakes in Memory →</Link>
  </section>;
}

function Trend({metric}: {metric: Metric}) {
  const [index, setIndex] = useState<number | null>(null);
  const period = metric.points.length;
  const {ticks, segments} = dailyPlot(metric.points);
  const selected = index ?? period - 1;
  const current = metric.points[selected]!;
  const label = date.format(new Date(current.day)) + " · " +
    (!current.practiced ? "No practice" : current.value === null ? "No measurement" : reading(metric,current));
  return <section className="trend" aria-label={metric.title}>
    <p>{metric.caption}</p>
    <strong className="block mt-2">{label}</strong>
    <div className="progress-plot">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".25"/>
            <stop offset="1" stopColor="currentColor" stopOpacity=".04"/>
          </linearGradient>
        </defs>
        {segments.map(segment => {
          const path = dailyCurve(segment);
          const start = segment[0]!.x;
          return <g key={start}>
            <path d={`${path} L${segment.at(-1)!.x},100 L${start},100 Z`} fill="url(#trend-fill)"/>
            <path d={path} fill="none" stroke="currentColor" strokeWidth="2.2" vectorEffect="non-scaling-stroke"/>
          </g>;
        })}
      </svg>
      {ticks.map(({day, x, y}, i) =>
        <div className="daily-tick" key={day} style={{left: x + "%"}} data-selected={i === selected} aria-hidden>
          {y === null ? <span>–</span> : <i style={{top: y + "%"}}/>}
          <time dateTime={day}>{Number(day.slice(-2))}</time>
        </div>)}
      <input type="range" min={0} max={period - 1} value={selected} aria-label={"Explore " + metric.title}
          aria-valuetext={label}
          onChange={event => setIndex(event.target.valueAsNumber)}
          onPointerMove={event => {
            const { left, width } = event.currentTarget.getBoundingClientRect();
            setIndex(Math.max(0, Math.min(period - 1, Math.round((event.clientX - left) / width * (period - 1)))));
          }}
          onFocus={() => setIndex(i => i ?? period - 1)} onBlur={() => setIndex(null)}
          onPointerLeave={event => { if (event.pointerType === "mouse" && !event.currentTarget.matches(":focus-visible")) setIndex(null); }}
        />
      </div>
    <div className="flex flex-wrap gap-2 justify-between text-muted text-sm">
      <span>{date.format(new Date(metric.points[0]!.day))} – {date.format(new Date(metric.points.at(-1)!.day))}</span>
      {ticks.some(t => t.y === null) && <span>A dash means no measurement.</span>}
    </div>
  </section>;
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
        <p>{active} active {active === 1 ? "day" : "days"}</p>
      </div>
      <div className="calendar-scroll">
          <div className="progress-grid" role="group" aria-label="Daily practice, use arrows to explore">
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

                <i data-count={Math.min(day.sessions.length, 3)} />
              </button>
            ))}
          </div>
        </div>
      <p className="calendar-caption" aria-live="polite">{!picked ? "One square per day, last 52 weeks." : <>{describeDay(selected)} {single && (single.hasReport || single.transcriptDeleted ?
          <Link className="ml-2" href={`/session/${single.id}/report`}>{single.title}{single.transcriptDeleted && " · Transcript deleted"} →</Link> :
          <span>{single.title} · Report unavailable</span>)}</>}</p>
      {picked && selected.sessions.length > 1 && <details key={selected.key} className="mt-1">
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
