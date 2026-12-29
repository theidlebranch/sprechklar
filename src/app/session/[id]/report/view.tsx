"use client";

import { PageHeader } from "../../../../components/layout/page-container";
import { FileText, RotateCcw } from "lucide-react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { SegmentedControl } from "../../../../components/ui/foundations";
import { Button, StatusMessage } from "../../../../components/ui/controls";
import { useStartPractice } from "../../../lesson-picker";
import { saveReportMode } from "./preference";

const DetailMode = createContext<"Simple" | "Nerd">("Simple");

export function ReportView({ initial, children, nerd }: {
  initial: "Simple" | "Nerd"; children: ReactNode; nerd: ReactNode;
}) {
  const [mode, setMode] = useState(initial);
  const [error, setError] = useState(false);
  useEffect(() => {
    function reveal() {
      const hash = location.hash;
      if (!/^#(turn-\d+|transcript)$/.test(hash)) return;
      const transcript = document.querySelector<HTMLDetailsElement>("#transcript");
      const target = document.getElementById(hash.slice(1));
      if (!target || !transcript) return;
      transcript.open = true;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:"center"});
    }
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, []);
  return <>
    <PageHeader title="Session report" icon={<FileText size={17} aria-hidden />}>
      <SegmentedControl label="Report detail" options={["Simple", "Nerd"] as const} value={mode}
        onChange={choice => {
          setMode(choice);
          setError(false);
          void saveReportMode(choice).catch(() => setError(true));
        }} />
    </PageHeader>
    <div className="report-body">
      {error && <StatusMessage>Couldn’t save your report preference. Try switching again.</StatusMessage>}
      <DetailMode.Provider value={mode}>{children}</DetailMode.Provider>
      {mode === "Nerd" && nerd}
    </div>
  </>;
}

export function Repeat(options: Parameters<typeof useStartPractice>[0]) {
  const {busy, start, message} = useStartPractice(options);
  return <div><Button className="bg-gold text-violet border-transparent hover:opacity-90" disabled={busy} onClick={start}><RotateCcw size={15} aria-hidden/>{busy ? "Starting…" : "Practise again"}</Button>{message}</div>;
}

export function Transcript({ reviewing, children }: { reviewing: boolean; children: ReactNode }) {
  // Keep the learner's disclosure state through refreshes, including a recheck decision.
  const [initiallyOpen] = useState(reviewing);
  // Browsers can open details before hydration when following a turn fragment.
  return <details suppressHydrationWarning open={initiallyOpen} id="transcript" className="report-conversation" tabIndex={-1}>
    <summary>Transcript</summary>
    {children}
  </details>;
}

export function TranscriptLine({simple, nerd}: {simple: ReactNode; nerd: ReactNode}) {
  return useContext(DetailMode) === "Simple" ? simple : nerd;
}
