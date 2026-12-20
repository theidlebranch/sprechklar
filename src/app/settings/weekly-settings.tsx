"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { Button, Input } from "../../components/ui/controls";
import { WeeklyGoal } from "../../lib/schemas/profile";
import { postPractice } from "../practice-request";

export function WeeklySettings({ initial }: { initial: number }) {
  const router = useRouter();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  return <form onSubmit={async event => {
    event.preventDefault();
    const goal = WeeklyGoal.safeParse(Number(new FormData(event.currentTarget).get("goal")));
    if (!goal.success) return setStatus("Enter a positive whole number.");
    setBusy(true);
    try {
      await postPractice("/api/settings/weekly", goal.data, z.object({ ok: z.literal(true) }));
      setStatus("Goal saved.");
      router.refresh();
    } catch {
      setStatus("Couldn’t save your goal. Try again.");
    } finally {
      setBusy(false);
    }
  }}>
    <p className="text-sm text-muted">Every finished conversation counts, Monday through Sunday.</p>
    <div className="flex items-center flex-wrap gap-3 mt-4 text-sm">
      <label className="flex items-center gap-2">
        <Input className="max-w-20" type="number" min={1} required name="goal" defaultValue={String(initial)}
          disabled={busy} onChange={() => setStatus("")} />
        Conversations per week
      </label>
      <Button disabled={busy} type="submit">Save goal</Button>
      <span role="status">{status}</span>
    </div>
  </form>;
}
