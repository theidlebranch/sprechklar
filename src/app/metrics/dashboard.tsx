"use client";

import { Fragment, useState } from "react";
import { ChevronRight } from "lucide-react";
import type { getMetrics } from "../../server/metrics";
import { summarize, type Row } from "./summary";
import "./metrics.css";

const format = (n: number | null) => n === null ? "—" : n.toLocaleString("en-US");
const date = (day: string) => new Date(day).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
type Counts = Pick<Row, "input" | "output" | "cached">;

function Cells({ input, output, cached }: Counts) {
  return <><td>{format(input)}</td><td>{format(output)}</td><td>{format(cached)}</td><td>{format(input + output)}</td></>;
}

export function Dashboard({ today, periods, rows }: Awaited<ReturnType<typeof getMetrics>>) {
  const [period, setPeriod] = useState<number>(periods[1]);
  const [provider, setProvider] = useState(true);
  const [expanded, setExpanded] = useState("");
  const [active, setActive] = useState("");
  const { days, breakdown, totals } = summarize(rows, today, period, provider);
  const peak = Math.max(1, ...days.map(d => d.input + d.output));
  const hovered = days.find(d => d.day === active);
  const counts = hovered ?? totals;
  const start = days[0]!.day;
  return <div className="metrics grid gap-5 min-w-0">
    <section className="card-surface">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h2>Daily tokens</h2>
        <div className="metric-switch" role="group" aria-label="Date range">
          {periods.map(p => <button key={p} aria-pressed={period === p} onClick={() => {
            setPeriod(p);
            setActive("");
          }}>{p} days</button>)}
        </div>
      </div>
      <p className="text-muted text-secondary">{hovered ? date(hovered.day) : date(start) + " – " + date(today)} · Berlin time</p>
      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 my-5">
        {(["Total", "Input", "Output", "Cached input"] as const).map((label, i) =>
          <div key={label}>
            <dt className="text-muted text-label">{i === 1 && <i className="bg-accent" />}{i === 2 && <i className="bg-sage" />}{label}</dt>
            <dd className="m-0 text-xl font-semibold">{format([counts.input + counts.output, counts.input, counts.output, counts.cached][i]!)}</dd>
          </div>)}
      </dl>
      {breakdown.length ? <>
        <div className="flex gap-2 text-label text-muted">
          <div className="flex flex-col justify-between text-right"><span>{format(peak)}</span><span>{format(Math.round(peak / 2))}</span><span>0</span></div>
          <div className="metric-plot" onMouseLeave={() => setActive("")}>
            {days.map(d => <button key={d.day}
              aria-label={date(d.day) + ", input " + format(d.input) + ", output " + format(d.output) + ", cached " + format(d.cached)}
              onMouseEnter={() => setActive(d.day)} onFocus={() => setActive(d.day)} onClick={() => setActive(d.day)} onBlur={() => setActive("")}>
              <span className="bg-sage" style={{ height: d.output / peak * 100 + "%" }} />
              <span className="bg-accent" style={{ height: d.input / peak * 100 + "%" }} />
            </button>)}
          </div>
        </div>
        <div className="flex justify-between mt-2 text-label text-muted"><span>{date(start)}</span><span>{date(days[Math.floor(period / 2)]!.day)}</span><span>{date(today)}</span></div>
      </> : <p className="py-8 text-center text-muted">No token usage reported for these dates.</p>}
    </section>
    {breakdown.length > 0 && <section className="card-surface">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>Breakdown</h2>
        <div className="metric-switch" role="group" aria-label="Breakdown">
          {["Provider", "Operation"].map((label, i) => <button key={label} aria-pressed={provider === (i === 0)}
            onClick={() => { setProvider(i === 0); setExpanded(""); }}>{label}</button>)}
        </div>
      </div>
      <div className="overflow-x-auto mt-4">
        <table>
          <thead><tr><th>{provider ? "Provider · Model" : "Operation"}</th><th>Input</th><th>Output</th><th>Cached</th><th>Total</th></tr></thead>
          <tbody>{breakdown.map(group => <Fragment key={group.label}>
            <tr><th scope="row"><button aria-expanded={expanded === group.label}
              onClick={() => setExpanded(expanded === group.label ? "" : group.label)}>
              <ChevronRight size={15} aria-hidden />{group.label}</button></th><Cells {...group} /></tr>
            {expanded === group.label && group.details.map(item => <tr key={item.label} className="bg-wash text-muted">
              <th scope="row" className="pl-6">{item.label}</th><Cells {...item} /></tr>)}
          </Fragment>)}</tbody>
          <tfoot><tr><th scope="row">Total</th><Cells {...totals} /></tr></tfoot>
        </table>
      </div>
    </section>}
    <p className="text-muted text-secondary">Only provider-reported tokens are counted, including retries. Cached tokens are included in input. A dash means no cache count was reported. Session feedback includes corrections and memory updates.</p>
  </div>;
}
