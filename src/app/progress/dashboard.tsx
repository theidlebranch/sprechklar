"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ChartNoAxesColumn } from "lucide-react";
import { SegmentedControl, EmptyState } from "../../components/ui/foundations";
import { StatusMessage } from "../../components/ui/controls";
import { saveReportMode } from "../session/[id]/report/preference";

const tabs = ["Overview", "Skill map", "History"] as const;

export function Dashboard({initial, children, nerd, history}: {
  initial: "Simple" | "Nerd"; children: ReactNode; nerd: ReactNode; history: ReactNode;
}) {
  const [mode, setMode] = useState(initial);
  const [error, fail] = useState(false);
  const [tab, select] = useState<typeof tabs[number]>("Overview");
  useEffect(() => {
    function restore() {
      if (["#practice", "#recall"].includes(location.hash)) select("History");
    }
    restore();
    window.addEventListener("hashchange", restore);
    return () => window.removeEventListener("hashchange", restore);
  }, []);
  return <>
    <header className="flex items-center justify-between gap-2 flex-wrap">
      <h1><ChartNoAxesColumn size={17} aria-hidden/>Progress</h1>
      {tab === "Overview" && <SegmentedControl label="Progress detail" options={["Simple","Nerd"] as const}
        value={mode} onChange={choice => {
          setMode(choice);
          fail(false);
          void saveReportMode(choice).catch(() => fail(true));
        }}/>}
    </header>
    {error && <StatusMessage>Couldn’t save your preference. Try switching again.</StatusMessage>}
    <nav aria-label="Progress" className="progress-tabs">{tabs.map(name =>
      <button key={name} aria-pressed={name === tab} onClick={() => select(name)}>{name}</button>)}</nav>
    {tab === "Overview" ? <>{children}{mode === "Nerd" && nerd}</> :
      tab === "History" ? history : <EmptyState title="Skill map" description="Your skill map is coming soon."/>}
  </>;
}
