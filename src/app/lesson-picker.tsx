"use client";

import { useManualTargets } from "./manual-targets";
import { opportunities } from "../lib/guidance";
import { Button, Select, StatusMessage } from "../components/ui/controls";
import Link from "next/link";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, type ReactNode } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { z } from "zod";
import type { OpenSetup } from "../lib/schemas/open-practice";
import type { CurriculumUnit } from "../lib/schemas/unit";
import { PracticeRequestError, postPractice } from "./practice-request";

import { ProgressDots } from "../components/ui/foundations";
import { SetupChips, StartSetup, restore } from "../components/ui/start-setup";
import { setupKey, type SessionSetup } from "../components/ui/setup";
import type { lessonProgress, scenarioProgress } from "./lesson-progress";

const StartedPractice = z.object({ id: z.uuid() });

type StartOptions = {
  unitId: string;
  scenarioId: string;
  open?: OpenSetup;
  focus?: string;
  grammarId?: string;
  followUpKey?: string;
  manualTarget?: string;
};

export function useStartPractice({ unitId, scenarioId, open, focus, grammarId, followUpKey, manualTarget }: StartOptions) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [modelIssue, setModelIssue] = useState(false);
  const submitting = useRef(false);
  const targets = useManualTargets(busy, focus, manualTarget);
  const retained = !manualTarget || targets.manualTargets?.includes(manualTarget);

  async function start() {
    if (submitting.current || targets.invalid) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    setModelIssue(false);
    try {
      const session = await postPractice("/api/sessions", {
        ...(open ? { open: { ...open, grammarId } } : { unitId, scenarioId, focus, grammarId }),
        followUpKey: retained ? followUpKey : undefined,
        manualTargets: targets.manualTargets,
      }, StartedPractice);
      router.push(`/session/${session.id}`);
    } catch (failure) {
      setModelIssue(failure instanceof PracticeRequestError && failure.code.startsWith("MODEL_"));
      setError(failure instanceof Error ? failure.message : "Could not start practice.");
      setBusy(false);
      submitting.current = false;
    }
  }

  const message = error && (
    <StatusMessage>{error}{modelIssue && <> <Link href="/settings">Open Settings</Link></>}</StatusMessage>
  );
  return { busy, start, message, targets, retained };
}

export function FeaturedActions({ unitId, scenarioId, suggestion }: {
  unitId: string; scenarioId: string; suggestion?: { label: string; reason: string };
}) {
  const [focus, setFocus] = useState("");
  const { busy, start, message, targets } = useStartPractice({ unitId, scenarioId, focus: focus || undefined });
  const choices = opportunities.filter(([id]) => id === scenarioId);
  return (
    <>
      {suggestion && (
        <div className="today-focus grid [justify-items:start] gap-[.55rem] mt-4 text-[.92rem] max-w-[43ch]">
          <p><strong lang="de">{suggestion.label}</strong> · {suggestion.reason}</p>
          <Select label="Optional expression" value={focus} disabled={busy} onChange={setFocus}
            options={[{ value: "", label: "Practise freely" }, ...choices.map(([, label]) => ({
              value: label, label: `Practise “${label}”`,
            }))]} />
          {focus && <p lang="de">{choices.find(([, label]) => label === focus)?.[2]}</p>}
        </div>
      )}
      <div className="today-actions flex items-center flex-wrap gap-y-[.9rem] gap-x-[1.25rem] mt-[.9rem]">
        <Button type="button" disabled={busy || targets.invalid} onClick={start}>
          {busy ? "Starting…" : "Start conversation"} <ArrowRight size={17} aria-hidden />
        </Button>
        {targets.field}
        <Link href="/preview/practice">Preview the café demo</Link>
      </div>
      {message}
    </>
  );
}

type Panel = "scenarios" | "words" | "grammar" | "speaker";
type LessonLevel = { level: CurriculumUnit["level"]; content: ReactNode };

export function LevelBrowser({ levels }: { levels: LessonLevel[] }) {
  const [selected, setSelected] = useState(levels[0]?.level);
  return (
    <section aria-labelledby="lesson-heading">
      <div className="today-heading flex items-center justify-between gap-[.65rem] flex-wrap mb-4">
        <h1 id="lesson-heading">Explore lessons</h1>
        <div className="today-levels flex p-[.2rem] bg-wash rounded-[.8rem]" role="group" aria-label="Lesson level">
          {levels.map(({ level }) => (
            <Button key={level} type="button" aria-pressed={selected === level} onClick={() => setSelected(level)}>
              {level}
            </Button>
          ))}
        </div>
      </div>
      {levels.find(item => item.level === selected)?.content}
    </section>
  );
}

type Lesson = ReturnType<typeof lessonProgress> & { id: string; title: string; chapter: number; tracking: boolean; goal: string };

export function LessonPicker({ lesson, userId, grammar, recommended }: {
  lesson: Lesson; userId: string; recommended: boolean;
  grammar: { id: string; label: string; scenarios: string[] }[];
}) {
  return <ScenarioPicker progress={lesson} userId={userId} grammar={grammar} title={lesson.title}>
    <div className="flex items-center gap-3">
      <span className="font-mono text-muted text-sm">{String(lesson.chapter).padStart(2, "0")}</span>
      <h3>{lesson.title}</h3>
      {recommended && <small className="lesson-badge">Recommended</small>}
    </div>
    <p title={lesson.goal} className="truncate text-muted text-sm">{lesson.goal}</p>
  </ScenarioPicker>;
}

type Scenario = ReturnType<typeof scenarioProgress>["next"];

export function ScenarioPicker({ progress, userId, grammar = [], title, focus, children }: {
  progress: ReturnType<typeof scenarioProgress> & { tracking: boolean };
  userId: string;
  title: string;
  grammar?: { id: string; label: string; scenarios: string[] }[];
  focus?: { id: string; rule: string; examples: string[] };
  children: ReactNode;
}) {
  const router = useRouter();
  const [selected, select] = useState(progress.next);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const key = (item: Scenario) => [focus?.id, item.unitId, item.id].filter(Boolean).join("/");
  const options = (id: string) => grammar.filter(topic => topic.scenarios.includes(id));

  async function start(item: Scenario, setup: SessionSetup) {
    setBusy(true);
    setError("");
    try {
      const { manualTargets, grammarId, partnerFirst } = setup;
      const session = await postPractice("/api/sessions", {
        unitId: item.unitId, scenarioId: item.id, manualTargets, grammarId: focus?.id ?? grammarId, partnerFirst,
      }, StartedPractice);
      router.push("/session/" + session.id);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not start practice.");
      setBusy(false);
    }
  }

  const [panel, setPanel] = useState<Panel | null>(null);
  const panelId = useId();
  const container = useRef<HTMLLIElement>(null);
  const choices = options(selected.id);
  function close() {
    container.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus({ preventScroll: true });
    setPanel(null);
  }

  function disclosure(name: Panel) {
    return {
      "aria-expanded": panel === name,
      "aria-controls": panel === name ? panelId : undefined,
      onClick: () => setPanel(panel === name ? null : name),
    };
  }

  return <li className="lesson-picker card-surface" ref={container} onKeyDown={event => {
    if (panel && event.key === "Escape") close();
  }}>
    <StartSetup userId={userId} scenarioId={key(selected)} myWords={[]} grammar={choices}
      busy={busy} onStart={setup => start(selected, setup)}
      lessonActions={({ setup, words, remember, update, start: startButton, warning }) => <>
        {children}
        <div className="lesson-controls">
          <strong>{selected.title}</strong>
          <div className="lesson-links">
            {progress.tracking && <ProgressDots progress={progress.scenarios.map(item => item.count ? "tried" : "new")} />}
            <button type="button" {...disclosure("scenarios")}>
              All scenarios ({progress.scenarios.length}) <ChevronDown size={14} aria-hidden />
            </button>
          </div>
          <SetupChips setup={setup} grammar={choices} fixedFocus={!!focus} actions={{
            words: disclosure("words"), grammar: disclosure("grammar"),
            speaker: disclosure("speaker"),
          }} />
          {startButton}
        </div>
        {warning}
        {error && <StatusMessage>{error} <Link href="/settings">Open Settings</Link></StatusMessage>}
        {panel && <section id={panelId} className="lesson-panel"
          aria-label={title + " " + panel}>
          {panel === "scenarios" && progress.scenarios.map(item =>
            <div className="scenario-option" key={item.id}>
              <button disabled={busy} aria-pressed={item === selected} onClick={() => {
                close();
                select(item);
                requestAnimationFrame(() => container.current?.querySelector<HTMLButtonElement>(".lesson-links button")?.focus({ preventScroll: true }));
              }}>
                <span className="scenario-mark">{item === selected && <ArrowRight size={16} aria-hidden />}</span>
                <span>{item.title}</span>
              </button>
              {progress.tracking && <small>{item.count ? item.count + "×" : "New"}</small>}
              <Button disabled={busy} onClick={() => {
                close();
                const saved = item === selected ? { setup } : restore(setupKey(userId, key(item)), options(item.id));
                if ("warning" in saved && saved.warning) { select(item); return; }
                void start(item, saved.setup);
              }}>Start</Button>
            </div>)}
          {panel === "words" && <div className="grid gap-3 max-w-xl">{words}</div>}
          {panel === "speaker" && <fieldset>
            <legend>Who speaks first?</legend>
            <label><input type="radio" name={panelId} checked={!setup.partnerFirst}
              onChange={() => update({ partnerFirst: false })} />You</label>
            <label><input type="radio" name={panelId} checked={setup.partnerFirst}
              onChange={() => update({ partnerFirst: true })} />Partner</label>
          </fieldset>}
          {panel === "grammar" && focus && <div className="grid gap-2">
            <p>{focus.rule}</p>
            {focus.examples.map(example => <p className="italic" lang="de" key={example}>{example}</p>)}
          </div>}
          {panel === "grammar" && !focus && <fieldset>
            <legend>Grammar focus</legend>
            {choices.length ? [{ id: "", label: "No focus" }, ...choices].map(item =>
              <label key={item.id}><input type="radio" name={panelId} checked={(setup.grammarId ?? "") === item.id}
                onChange={() => update({ grammarId: item.id || undefined })} />{item.label}</label>
            ) : <p>No grammar focus is available for this scenario.</p>}
          </fieldset>}
          {panel !== "scenarios" && !(focus && panel === "grammar") && remember}
        </section>}
      </>} />
  </li>;
}
