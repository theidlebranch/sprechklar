"use client";

import { PageHeader } from "../components/layout/page-container";
import { useManualTargets } from "./manual-targets";
import { Button, StatusMessage } from "../components/ui/controls";
import Link from "next/link";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, type ReactNode } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { z } from "zod";
import type { OpenSetup } from "../lib/schemas/open-practice";
import type { CurriculumUnit } from "../lib/schemas/unit";
import { PracticeRequestError, postPractice } from "./practice-request";

import { ProgressDots } from "../components/ui/foundations";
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

type LessonLevel = { level: CurriculumUnit["level"]; content: ReactNode };

export function LevelBrowser({ levels }: { levels: LessonLevel[] }) {
  const [selected, setSelected] = useState(levels[0]?.level);
  return (
    <section aria-labelledby="lesson-heading">
      <PageHeader title="Explore lessons" id="lesson-heading">
        <div className="page-levels" role="group" aria-label="Lesson level">
          {levels.map(({ level }) => (
            <Button key={level} type="button" aria-pressed={selected === level} onClick={() => setSelected(level)}>
              {level}
            </Button>
          ))}
        </div>
      </PageHeader>
      {levels.find(item => item.level === selected)?.content}
    </section>
  );
}

type Lesson = ReturnType<typeof lessonProgress> & { id: string; title: string; chapter: number; tracking: boolean; goal: string };

export function LessonPicker({ lesson }: { lesson: Lesson }) {
  return <ScenarioPicker progress={lesson} title={lesson.title}>
    <div className="flex items-center gap-3">
      <span className="font-mono text-muted text-sm">{String(lesson.chapter).padStart(2, "0")}</span>
      <h3>{lesson.title}</h3>
    </div>
    <p title={lesson.goal} className="truncate text-muted text-sm">{lesson.goal}</p>
  </ScenarioPicker>;
}

type Scenario = ReturnType<typeof scenarioProgress>["next"];

export function ScenarioPicker({ progress, title, grammarId, children }: {
  progress: ReturnType<typeof scenarioProgress> & { tracking: boolean };
  title: string;
  grammarId?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [selected, select] = useState(progress.next);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start(item: Scenario) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const session = await postPractice("/api/sessions", {
        unitId: item.unitId, scenarioId: item.id, grammarId,
      }, StartedPractice);
      router.push("/session/" + session.id);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not start practice.");
      setBusy(false);
    }
  }

  const [expanded, setExpanded] = useState(false);
  const panelId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  function close() {
    setExpanded(false);
    trigger.current?.focus({ preventScroll: true });
  }

  return <li className="lesson-picker card-surface" onKeyDown={event => {
    if (expanded && event.key === "Escape") close();
  }}>
    {children}
    <div className="lesson-controls">
      <strong>{selected.title}</strong>
      <div className="lesson-links">
        {progress.tracking && <ProgressDots progress={progress.scenarios.map(item => item.count ? "tried" : "new")} />}
        <button type="button" ref={trigger} aria-expanded={expanded} aria-controls={expanded ? panelId : undefined}
          onClick={() => setExpanded(!expanded)}>
          All scenarios ({progress.scenarios.length}) <ChevronDown size={14} aria-hidden />
        </button>
      </div>
      <Button disabled={busy} onClick={() => start(selected)}>{busy ? "Starting…" : "Start"}</Button>
    </div>
    {error && <StatusMessage>{error} <Link href="/settings">Open Settings</Link></StatusMessage>}
    {expanded && <section id={panelId} className="lesson-panel" aria-label={title + " scenarios"}>
      {progress.scenarios.map(item =>
        <div className="scenario-option" key={item.id}>
          <button disabled={busy} aria-pressed={item === selected} onClick={() => {
            close();
            select(item);
          }}>
            <span className="scenario-mark">{item === selected && <ArrowRight size={16} aria-hidden />}</span>
            <span>{item.title}</span>
          </button>
          {progress.tracking && <small>{item.count ? item.count + "×" : "New"}</small>}
          <Button disabled={busy} onClick={() => start(item)}>Start</Button>
        </div>)}
    </section>}
  </li>;
}
