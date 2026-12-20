"use client";

import { useState, type ReactNode } from "react";
import { ChartNoAxesColumn } from "lucide-react";
import { SegmentedControl } from "../../components/ui/foundations";
import { StatusMessage } from "../../components/ui/controls";
import { saveReportMode } from "../session/[id]/report/preference";

export function Dashboard({initial, children, nerd}: {
  initial: "Simple" | "Nerd"; children: ReactNode; nerd: ReactNode;
}) {
  const [mode, setMode] = useState(initial);
  const [error, fail] = useState(false);
  return <>
    <header className="flex items-center justify-between gap-2 flex-wrap">
      <h1><ChartNoAxesColumn size={17} aria-hidden/>Progress</h1>
      <SegmentedControl label="Progress detail" options={["Simple","Nerd"] as const}
        value={mode} onChange={choice => {
          setMode(choice);
          fail(false);
          void saveReportMode(choice).catch(() => fail(true));
        }}/>
    </header>
    {error && <StatusMessage>Couldn’t save your preference. Try switching again.</StatusMessage>}
    {children}
    {mode === "Nerd" && nerd}
  </>;
}
