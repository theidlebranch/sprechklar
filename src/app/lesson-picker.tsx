"use client";

import { useManualTargets } from "./manual-targets";
import { opportunities } from "../lib/guidance";
import { Button, InputGroup, Select, StatusMessage } from "../components/ui/controls";
import Link from "next/link";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { z } from "zod";
import type { OpenSetup } from "../lib/schemas/open-practice";
import type { CurriculumUnit } from "../lib/schemas/unit";
import { PracticeRequestError, postPractice } from "./practice-request";

type Props = { counts: Record<string, number> | null; lesson: Pick<CurriculumUnit, "id" | "chapter" | "title" | "canDo" | "scenarios"> };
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
      {levels.map(({ level, content }) => <div key={level} hidden={level !== selected}>{content}</div>)}
    </section>
  );
}

export function LessonPicker({ lesson, counts }: Props) {
  const tried = lesson.scenarios.filter(s => counts?.[s.id]).length;
  const [scenarioId, setScenarioId] = useState(lesson.scenarios[0]?.id ?? "");
  const { busy, start, message, targets } = useStartPractice({ unitId: lesson.id, scenarioId });

  return (
    <li className="lesson-picker today-lesson flex flex-col justify-between items-stretch gap-[1.1rem] p-[clamp(1.05rem,_2vw,_1.45rem)] rounded-[1.05rem] bg-surface border border-solid border-line">
      <div className="today-description">
        <div className="flex items-center flex-wrap gap-y-[.55rem] gap-x-4 justify-between">
          <h3>
            {lesson.chapter && <span aria-hidden>{String(lesson.chapter).padStart(2, "0")}</span>}
            <span>{lesson.title}</span>
          </h3>
          {counts && (
            <small className="today-coverage" data-tried={tried > 0}>
              {tried} of {lesson.scenarios.length} practised
            </small>
          )}
        </div>
        <p>{lesson.scenarios.find(s => s.id === scenarioId)?.task ?? lesson.canDo}</p>
      </div>
      <form onSubmit={(event) => { event.preventDefault(); void start(); }}>
        {targets.field}
        <InputGroup label={lesson.title}>
          <Select label={`Scenario for ${lesson.title}`} value={scenarioId}
            onChange={setScenarioId} disabled={busy}
            options={lesson.scenarios.map(({ id, title }) => ({
              value: id, label: title,
              badge: counts && <small className="today-coverage" data-tried={Boolean(counts[id])}>
                {counts[id] ? `${counts[id]}×` : "New"}
              </small>,
            }))} />
          <Button type="submit" disabled={busy || targets.invalid}>{busy ? "Starting…" : "Start"}</Button>
        </InputGroup>
        {message}
      </form>
    </li>
  );
}
