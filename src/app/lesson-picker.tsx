"use client";

import { useManualTargets } from "./manual-targets";
import { StatusMessage } from "../components/ui/controls";
import Link from "next/link";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { z } from "zod";
import type { OpenSetup } from "../lib/schemas/open-practice";
import { PracticeRequestError, postPractice } from "./practice-request";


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
