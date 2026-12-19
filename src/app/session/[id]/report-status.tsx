"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { z } from "zod";
import { postPractice } from "../../practice-request";

export function ReportStatus({ id, status, revision }: { id: string; revision: number; status: "queued" | "running" | "ready" | "failed" | "empty" }) {
  const router = useRouter();
  const [submittedAt, setSubmittedAt] = useState<number | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (status !== "queued" && status !== "running" && submittedAt === null) return;
    const timer = setInterval(() => {
      router.refresh();
      if (submittedAt !== null && Date.now() - submittedAt > 10_000) setSubmittedAt(null);
    }, 2_500);
    return () => clearInterval(timer);
  }, [router, status, submittedAt]);

  async function retry() {
    setError("");
    setSubmittedAt(Date.now());
    try {
      await postPractice(`/api/sessions/${id}/analysis`, { revision }, z.object({ accepted: z.literal(true) }));
      router.refresh();
    } catch (failure) {
      setSubmittedAt(null);
      setError(failure instanceof Error ? failure.message : "Could not request analysis.");
    }
  }

  if (status === "empty") return <p>There are no learner messages to analyse.</p>;
  if (status === "ready") return null;
  return (
    <div>
      <p role="status">{status === "failed" && submittedAt === null ? "Analysis is unavailable." : "Checking corrections…"}</p>
      {(status === "failed" || status === "queued") && <button type="button" disabled={submittedAt !== null} onClick={() => void retry()}>Retry analysis</button>}
      {error && <p role="alert" className="practice-error">{error}</p>}
    </div>
  );
}
