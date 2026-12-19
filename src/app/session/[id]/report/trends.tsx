import type { summarize } from "../../../../server/conversation/report-detail";

type Summary = ReturnType<typeof summarize>;

export function Trends({ current, previous }: { current: Summary; previous: Summary[] }) {
  const charts = ([
    ["speaking", "Speaking time", " s"],
    ["words", "Words per reply", ""],
    ["latency", "Mean latency", " s"],
  ] as const).map(([key, title, unit]) => {
    const values = previous.map(row => row[key]);
    const measured = values.filter(v => v !== null);
    const now = current[key];
    if (now === null || !measured.length) return null;
    const mean = measured.reduce((a,b) => a+b, 0) / measured.length;
    const delta = Number((now - mean).toFixed(1));
    const max = Math.max(now, ...measured);
    return <figure key={key}>
      <figcaption>{title}</figcaption>
      <div className="trend-value">
        <strong>{now.toFixed(1)}{unit}</strong>
        <span>{delta > 0 && "+"}{delta}{unit}</span>
      </div>
      <ol>
        {[...values, now].map((value, i) => {
          const label = i === values.length ? "Now" : "−" + (values.length - i);
          const reading = value === null ? "—" : value.toFixed(1) + unit;
          return <li key={i} title={reading}>
            <div className="trend-track">
              {value !== null && <span style={{height: max ? value / max * 100 + "%" : 0}} />}
              {value === null && <span aria-hidden>—</span>}
            </div>
            <span>{label}</span><span className="sr-only"> {reading}</span>
          </li>;
        })}
      </ol>
    </figure>;
  }).filter(Boolean);
  return charts.length ? <section>
    <h2>Recent sessions</h2>
    <p className="text-muted text-sm">Changes compare this session with the average of up to five previous sessions.</p>
    <div className="report-trends">{charts}</div>
  </section> : null;
}
