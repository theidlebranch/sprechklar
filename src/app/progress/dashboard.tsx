"use client";

import { useState, type ReactNode } from "react";
import { PageHeader } from "../../components/layout/page-container";
import { SegmentedControl } from "../../components/ui/foundations";
import { StatusMessage } from "../../components/ui/controls";
import { saveReportMode } from "../session/[id]/report/preference";

export function Dashboard({initial, children, nerd}: {
  initial: "Simple" | "Nerd"; children: ReactNode; nerd: ReactNode;
}) {
  const [mode, setMode] = useState(initial);
  const [error, fail] = useState(false);
  return <>
    <PageHeader title="Progress">
      <SegmentedControl label="Progress detail" options={["Simple","Nerd"] as const}
        value={mode} onChange={choice => {
          setMode(choice);
          fail(false);
          void saveReportMode(choice).catch(() => fail(true));
        }}/>
    </PageHeader>
    {error && <StatusMessage>Couldn’t save your preference. Try switching again.</StatusMessage>}
    {children}
    {mode === "Nerd" && nerd}
  </>;
}
