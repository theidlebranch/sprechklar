import { CircleCheck, Circle } from "lucide-react";
import { abilities } from "../../lib/abilities";
import { EmptyState } from "../../components/ui/foundations";
import type { getActivity } from "../../server/activity";
import { durationLabel } from "./progress";

type Sessions = NonNullable<Awaited<ReturnType<typeof getActivity>>>["sessions"];
type Point = { day: string; value: number; extra?: number };
const recent = 14;
const minimum = 3;

function Chart({ title, data, caption, line, unit = "", daily }: {
  title: string; data: Point[]; caption: string; line?: boolean; unit?: string; daily?: boolean;
}) {
  const points = data.slice(-recent);
  const max = Math.max(1, ...points.map(p => line ? Math.max(p.value, p.extra ?? 0) : p.value + (p.extra ?? 0)));
  const reading = (p: Point) => [p.value, p.extra].flatMap(n => n === undefined ? [] : Number(n.toFixed(2)) + unit).join(" / ");
  const path = (key: "value" | "extra") => points.map((p,i) =>
    [100 * (i + .5) / points.length, 100 - 98 * (p[key] ?? 0) / max].join(",")).join(" ");
  const last = points.at(-1);
  const required = daily ? 2 : minimum;
  return <section>
    <h2>{title}</h2>
    {!last || points.length < required ?
      <EmptyState title={daily ? "Needs 2 days" : "Needs 3 sessions"} description={caption}/> :
      <>
        <p className="text-muted">{caption}</p>
        <strong>Latest · {reading(last)}</strong>
        <div className="data-plot">
          {line && <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <polyline points={path("value")}/>
            {last.extra !== undefined && <polyline points={path("extra")}/>}
          </svg>}
          {points.map((p,i) => <div key={i} title={p.day + " · " + reading(p)}>
            <span className="sr-only">{p.day} · {reading(p)}</span>
            {!line && <><i style={{height: p.value / max * 100 + "%"}}/>
              {p.extra !== undefined && <i style={{height: p.extra / max * 100 + "%"}}/>}</>}
          </div>)}
        </div>
        <small className="flex justify-between"><span>{points[0]!.day}</span>{last.day}</small>
      </>}
  </section>;
}

export function Nerd({ sessions, exposure }: { sessions: Sessions; exposure: number[] }) {
  const ordered = sessions.slice().reverse();
  function series(key: keyof Sessions[number]["stats"], second?: keyof Sessions[number]["stats"]) {
    return ordered.flatMap(({day,stats}) => {
      const value = stats[key];
      const extra = second && stats[second];
      return value === null || extra === null ? [] : [{day, value, extra}];
    });
  }
  const timed = ordered.filter(s => s.activeMs !== null);
  const days = Array.from(Map.groupBy(timed, s => s.day), ([day, rows]) =>
    ({day, value: rows.reduce((n,s) => n + s.activeMs!, 0) / 60000}));
  const unlocked = new Set(ordered.flatMap(s => s.abilities));
  return <>
    <p className="text-muted">Last {recent} measured days or sessions per chart. Speech-recognition confidence is an estimate.</p>
    <div className="insights">
      <Chart title="Speaking time per day" unit=" min" daily data={days}
        caption={timed.length ? durationLabel(timed.reduce((n,s) => n + s.activeMs!, 0)) + " active of " +
          durationLabel(timed.reduce((n,s) => n + s.minutes * 60000, 0)) + " total across timed sessions." : "Speak or type in a conversation to start tracking active time."}/>
      <Chart title="Words per turn" line data={series("average","longest")} caption="Average (green) / longest turn (gold) per session"/>
      <Chart title="Time to start speaking" line unit=" s" data={series("latency")} caption="Average delay after playback. This may fall as confidence grows."/>
      <Chart title="Spoken vs typed turns" data={series("spoken","typed")} caption="Spoken, including mixed (green) / typed only (gold)"/>
      <Chart title="English fallbacks" data={series("english")} caption="Turns with English in place of German per analysed session"/>
      <Chart title="Hints used" data={series("hints")} caption="Turns with a hint per session"/>
      <Chart title="Self-corrections" data={series("corrections")} caption="Dictated turns edited before sending per session"/>
      <section><h2>Vocabulary by exposure</h2>
        {exposure.some(Boolean) ? exposure.map((n,i) => <p key={i} className="flex justify-between mt-3">
          {["1 conversation", "2 conversations", "3+ conversations"][i]}<strong>{n} words</strong>
        </p>) : <EmptyState title="Needs saved words" description="Use a word in a conversation to see it here."/>}
      </section>
      <section className="col-span-full"><h2>Can-do coverage</h2>
        <p className="text-muted">Checked when session analysis finds an example in your replies.</p>
        <ul className="grid sm:grid-cols-2 gap-2 mt-3">{Object.entries(abilities).map(([id,text]) =>
          <li key={id} className="flex items-center gap-2">
            {unlocked.has(id) ? <CircleCheck size={16} className="text-sage" aria-hidden/> : <Circle size={16} className="text-muted" aria-hidden/>}
            <span className="sr-only">{unlocked.has(id) ? "Demonstrated" : "Not observed"}</span>{text}
          </li>)}</ul>
      </section>
    </div>
  </>;
}
