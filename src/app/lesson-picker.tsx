"use client";

import { Button, InputGroup, Select, StatusMessage } from "../components/ui/controls";
import Link from "next/link";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { z } from "zod";
import type { CurriculumUnit } from "../lib/schemas/unit";
import { PracticeRequestError, postPractice } from "./practice-request";

type Props = { lesson: Pick<CurriculumUnit, "id" | "chapter" | "title" | "canDo" | "scenarios"> };
const StartedPractice = z.object({ id: z.uuid() });

export function LessonPicker({ lesson }: Props) {
  const router = useRouter();
  const firstScenario = lesson.scenarios[0]?.id ?? "";
  const [scenarioId, setScenarioId] = useState(firstScenario);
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
      const session = await postPractice("/api/sessions", { unitId: lesson.id, scenarioId }, StartedPractice);
      router.push(`/session/${session.id}`);
    } catch (failure) {
      setModelIssue(failure instanceof PracticeRequestError && failure.code.startsWith("MODEL_"));
      setError(failure instanceof Error ? failure.message : "Could not start practice.");
      setBusy(false);
      submitting.current = false;
    }
  }

  return (
    <li className="lesson-picker">
      <div>
        <strong>{lesson.chapter && `${lesson.chapter}. `}{lesson.title}</strong>
        <p>{lesson.scenarios.find(s => s.id === scenarioId)?.task ?? lesson.canDo}</p>
      </div>
      <form onSubmit={(event) => { event.preventDefault(); void start(); }}>
        <InputGroup label={lesson.title}>
          <Select label={`Scenario for ${lesson.title}`} value={scenarioId}
            onChange={setScenarioId} disabled={busy}
            options={lesson.scenarios.map(({ id, title }) => ({ value: id, label: title }))} />
          <Button type="submit" disabled={busy}>{busy ? "Starting…" : "Start"}</Button>
        </InputGroup>
        {error && <StatusMessage>{error}{modelIssue && <> <Link href="/settings">Open Settings</Link></>}</StatusMessage>}
      </form>
    </li>
  );
}
