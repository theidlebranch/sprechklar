"use client";

import { ArrowDownLeft, ArrowUpRight, Database, Cpu, Layers, ChevronRight, MessageSquare, Target, ClipboardList, Clock, Timer, type LucideIcon } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip";
import { dailyCurve } from "./curve";
import { useState } from "react";
import { PageHeader } from "../../components/layout/page-container";
import { SegmentedControl } from "../../components/ui/foundations";
import type { getMetrics } from "../../server/metrics";
import { summarize } from "./summary";

type Summary = ReturnType<typeof summarize>;
type Group = Summary["breakdown"][number];
const format = (n: number | null) => n === null ? "—" : n.toLocaleString("en-US");
const date = (day: string) => new Date(day).toLocaleDateString("en-GB", { month: "short", day: "numeric", timeZone: "UTC" });
const callsLabel = (n: number) => format(n) + (n === 1 ? " call" : " calls");
const share = (n: number | null, base: number) => n === null || !base ? "—" : Math.round(100 * n / base) + "%";
const seconds = (ms: number | null) => ms === null ? "—" : ms > 0 && ms < 100 ? "<0.1 s" : (ms / 1000).toFixed(1) + " s";
const timing = (g: Pick<Group, "calls" | "median" | "p95">) =>
  callsLabel(g.calls) + " · typical " + seconds(g.median) + " · slow " + seconds(g.p95);
const counts = (g: Pick<Group, "input" | "output" | "cached">) =>
  "Input " + format(g.input) + " · Output " + format(g.output) + " · Cached " + format(g.cached);

function DailyTokens({days}: Pick<Summary, "days">) {
  const [index, select] = useState<number | null>(null);
  const last = days.length - 1;
  const peak = Math.max(1, ...days.map(d => d.input + d.output));
  const points = days.map(({day,input,output,cached}, i) => ({
    x: 100 * i / last, y: 99 - 92 * (input + output) / peak,
    label: date(day) + " · " + format(input + output) + " total tokens",
    detail: counts({input,output,cached}),
  }));
  const path = dailyCurve(points);
  const point = points[index ?? last]!;
  return <>
    <div className="usage-plot">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="usage-fill" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".25"/>
            <stop offset="1" stopColor="currentColor" stopOpacity=".04"/>
          </linearGradient>
        </defs>
        <path d={`${path} L100,100 L0,100 Z`} fill="url(#usage-fill)"/>
        <path d={path} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
      </svg>
      {index !== null && <>
        <i style={{left: point.x + "%", top: point.y + "%"}}/>
        <span style={{left: `clamp(6rem, ${point.x}%, 100% - 6rem)`}}>{point.label}</span>
      </>}
      <input type="range" min={0} max={last} value={index ?? last} aria-label="Explore daily tokens"
        aria-valuetext={point.label + " · " + point.detail}
        onChange={event => select(event.target.valueAsNumber)}
        onFocus={() => select(i => i ?? last)} onBlur={() => select(null)}
        onPointerMove={event => {
          const {left,width} = event.currentTarget.getBoundingClientRect();
          select(Math.max(0, Math.min(last, Math.round((event.clientX - left) / width * last))));
        }}
        onPointerLeave={event => { if (!event.currentTarget.matches(":focus-visible")) select(null); }}/>
    </div>
    <div className="usage-axis">
      <span>{date(days[0]!.day)}</span>
      <span>{index === null ? "Daily tokens, Berlin time" : point.detail}</span>
      <span>{date(days[last]!.day)}</span>
    </div>
  </>;
}

const taskIcons: Record<string, LucideIcon> = {
  "Chat replies": MessageSquare,
  "Goal checks": Target,
  "Session feedback & memory": ClipboardList,
};

function UsageIcon({label, model}: {label: string; model: boolean}) {
  const Icon = model ? Cpu : taskIcons[label] ?? Layers;
  return <span className="usage-icon" data-model={model}><Icon size={16} aria-hidden/></span>;
}

function TokenCounts({data}: {data: Group}) {
  return <dl className="token-counts">
    <div><dt><ArrowDownLeft aria-hidden/>Input</dt><dd>{format(data.input)}</dd></div>
    <div><dt><ArrowUpRight aria-hidden/>Output</dt><dd>{format(data.output)}</dd></div>
    <div><dt><Database aria-hidden/>Cached input</dt><dd>{format(data.cached)}</dd></div>
    <div><dt><Clock aria-hidden/>Typical (median)</dt><dd>{seconds(data.median)}</dd></div>
    <div><dt><Timer aria-hidden/>Slow (95th pct.)</dt><dd>{seconds(data.p95)}</dd></div>
  </dl>;
}

function UsageRow({group, total, byModel, first}: {group: Group; total: number; byModel: boolean; first: boolean}) {
  const tokens = group.input + group.output;
  return <details open={first}>
    <summary className="usage-grid">
      <span className="usage-name flex items-center gap-3 font-medium"><ChevronRight size={13} aria-hidden/>
        <UsageIcon label={group.label} model={byModel}/>{group.label}
      </span>
      <span><span className="sr-only">Calls </span>{format(group.calls)}</span>
      <span><span className="sr-only">Tokens </span>{format(tokens)}</span>
      <span className="usage-share">
        <span className="usage-bar"><i style={{width: (total ? 100 * tokens / total : 0) + "%"}}/></span>
        {share(tokens,total)}
      </span>
    </summary>
    <div className="usage-expanded">
      <TokenCounts data={group}/>
      {group.details.length === 1 ? <p>{byModel ? "Task" : "Model"} <b>{group.details[0]!.label}</b></p>
        : <div className="usage-detail">
          <p>{byModel ? "Tasks using this model" : "Models used for this task"}</p>
          {group.details.map(item => {
            const subtotal = item.input + item.output;
            return <div key={item.label}>
              <UsageIcon label={item.label} model={!byModel}/>
              <div>
                <div className="usage-row"><b>{item.label}</b><span><b>{format(subtotal)}</b> · {share(subtotal,tokens)}</span></div>
                <span>{timing(item)}</span>
                <div className="usage-io">
                  <span>Input <b>{format(item.input)}</b></span>
                  <span>Output <b>{format(item.output)}</b></span>
                  <span>Cached <b>{format(item.cached)}</b></span>
                </div>
              </div>
            </div>;
          })}
        </div>}
    </div>
  </details>;
}

function UsageHint({label, description}: {label: string; description: string}) {
  return <Tooltip>
    <TooltipTrigger type="button" className="usage-hint">{label}</TooltipTrigger>
    <TooltipContent className="tooltip max-w-[min(17rem,_85vw)]" side="top">{description}</TooltipContent>
  </Tooltip>;
}

const modes = ["By task", "By model"] as const;

export function Dashboard({ today, periods, rows }: Awaited<ReturnType<typeof getMetrics>>) {
  const [period, setPeriod] = useState<number>(periods[1]);
  const [mode, setMode] = useState<typeof modes[number]>("By task");
  const byModel = mode === "By model";
  const {days, breakdown, totals, calls} = summarize(rows, today, period, byModel);
  const total = totals.input + totals.output;
  return <>
    <PageHeader title="Usage">
      <SegmentedControl label="Date range" options={periods.map(n => n + " days")}
        value={period + " days"} onChange={label => setPeriod(parseInt(label,10))}/>
    </PageHeader>
    {calls ? <>
      <section className="usage-card" aria-label="Token usage">
        <div className="usage-total">
          <div><strong>{format(total)}</strong> <UsageHint label="total tokens" description="Tokens sent to the model and tokens it generated. Cached input counts once."/> · <UsageHint label={callsLabel(calls)} description="Model requests with reported tokens, including retries."/></div>
          <p>{share(totals.input,total)} input · {share(totals.output,total)} output · {share(totals.cached,totals.input)} of input cached</p>
        </div>
        <DailyTokens key={period} days={days}/>
      </section>
      <section className="usage-list">
        <div className="usage-row">
          <h2>Where tokens go</h2>
          <SegmentedControl label="Breakdown" options={modes} value={mode} onChange={setMode}/>
        </div>
        <div className="usage-table [border:var(--divider)] rounded-card bg-surface overflow-hidden text-secondary">
          <div className="usage-grid usage-columns">
            <span>{byModel ? "Model" : "Task"}</span><span>Calls</span><span>Tokens</span><span>Share</span>
          </div>
          {breakdown.map((group,i) => <UsageRow key={period + mode + group.label}
            group={group} total={total} byModel={byModel} first={i === 0}/>)}
        </div>
        <footer>Calls include retries. A dash means unavailable.</footer>
      </section>
    </> : <p role="status">No token usage reported in the last {period} days.</p>}
  </>;
}
