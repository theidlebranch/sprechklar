"use client";

import { Button, InputGroup, Select, StatusMessage } from "../components/ui/controls";
import Link from "next/link";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import styles from "./today.module.css";
import { z } from "zod";
import type { CurriculumUnit } from "../lib/schemas/unit";
import { PracticeRequestError, postPractice } from "./practice-request";

type Props = { lesson: Pick<CurriculumUnit, "id" | "chapter" | "title" | "canDo" | "scenarios"> };
const StartedPractice = z.object({ id: z.uuid() });

function useStartPractice(unitId: string, scenarioId: string) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [modelIssue, setModelIssue] = useState(false);
  const submitting = useRef(false);

  async function start() {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    setModelIssue(false);
    try {
      const session = await postPractice("/api/sessions", { unitId, scenarioId }, StartedPractice);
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
  return { busy, start, message };
}

export function FeaturedActions({ unitId, scenarioId }: { unitId: string; scenarioId: string }) {
  const { busy, start, message } = useStartPractice(unitId, scenarioId);
  return (
    <>
      <div className={styles.actions}>
        <Button type="button" disabled={busy} onClick={start}>
          {busy ? "Starting…" : "Start conversation"} <ArrowRight size={17} aria-hidden />
        </Button>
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
    <section className={styles.catalogue} aria-labelledby="lessons">
      <div className={styles.heading}>
        <h2 id="lessons">Explore lessons</h2>
        <div className={styles.levels} role="group" aria-label="Lesson level">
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

export function LessonPicker({ lesson }: Props) {
  const [scenarioId, setScenarioId] = useState(lesson.scenarios[0]?.id ?? "");
  const { busy, start, message } = useStartPractice(lesson.id, scenarioId);

  return (
    <li className={`lesson-picker ${styles.lesson}`}>
      <div className={styles.description}>
        <h3>
          {lesson.chapter && <span aria-hidden>{String(lesson.chapter).padStart(2, "0")}</span>}
          <span>{lesson.title}</span>
        </h3>
        <p>{lesson.scenarios.find(s => s.id === scenarioId)?.task ?? lesson.canDo}</p>
      </div>
      <form onSubmit={(event) => { event.preventDefault(); void start(); }}>
        <InputGroup label={lesson.title}>
          <Select label={`Scenario for ${lesson.title}`} value={scenarioId}
            onChange={setScenarioId} disabled={busy}
            options={lesson.scenarios.map(({ id, title }) => ({ value: id, label: title }))} />
          <Button type="submit" disabled={busy}>{busy ? "Starting…" : "Start"}</Button>
        </InputGroup>
        {message}
      </form>
    </li>
  );
}
