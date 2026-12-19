"use client";

import { LoaderCircle, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { z } from "zod";
import { postPractice } from "../../practice-request";

export function ReportStatus({
  id,
  status,
  revision,
  conversation,
}: {
  conversation?: boolean;
  id: string;
  revision: number;
  status: "queued" | "running" | "ready" | "failed" | "empty";
}) {
  const router = useRouter();
  const [submission, setSubmission] = useState<{ at: number; revision: number } | null>(null);
  const submittedAt = submission?.revision === revision ? submission.at : null;
  const [error, setError] = useState("");
  const pending = status === "queued" || status === "running";
  const [watching, setWatching] = useState(pending);
  useEffect(() => {
    if (!watching || pending || submittedAt !== null) return;
    const timeout = setTimeout(() => setWatching(false), 3500);
    return () => clearTimeout(timeout);
  }, [watching, pending, submittedAt]);
  useEffect(() => {
    if (status !== "queued" && status !== "running" && submittedAt === null) return;
    const timer = setInterval(() => {
      router.refresh();
      if (submittedAt !== null && Date.now() - submittedAt > 10_000) setSubmission(null);
    }, 2_500);
    return () => clearInterval(timer);
  }, [router, status, submittedAt]);

  async function retry() {
    setError("");
    setWatching(true);
    setSubmission({ at: Date.now(), revision });
    try {
      await postPractice(`/api/sessions/${id}/analysis`, { revision }, z.object({ accepted: z.literal(true) }));
      router.refresh();
    } catch (failure) {
      setSubmission(null);
      setError(failure instanceof Error ? failure.message : "Could not request analysis.");
    }
  }

  const busy = pending || (status === "failed" && submittedAt !== null);
  return (
    <div className="flex items-center gap-2 text-sm text-muted">
      <span role="status" className="inline-flex items-center gap-2">
        {busy ? (
          <>
            <LoaderCircle aria-hidden size={16} className="motion-safe:animate-spin" />
            {conversation ? "Preparing your report…" : "Reviewing conversation…"}
          </>
        ) : status === "failed" ? (
          "Review failed"
        ) : status === "empty" ? (
          "No review required"
        ) : (
          watching && (
            <>
              <Check aria-hidden size={16} />
              Review complete
            </>
          )
        )}
      </span>
      {status === "failed" && !busy && (
        <button type="button" className="underline" onClick={() => void retry()}>
          Retry
        </button>
      )}
      {error && (
        <span role="alert" className="practice-error">
          {error}
        </span>
      )}
    </div>
  );
}
