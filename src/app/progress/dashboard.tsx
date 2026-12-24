"use client";

import { useState, type ReactNode } from "react";
import { PageHeader } from "../../components/layout/page-container";
import { SegmentedControl } from "../../components/ui/foundations";

const views = ["Overview", "Speaking details"] as const;

export function Dashboard({ children, details }: { children: ReactNode; details: ReactNode }) {
  const [view, setView] = useState<typeof views[number]>("Overview");
  return <>
    <PageHeader title="Progress">
      <SegmentedControl label="Progress view" options={views} value={view} onChange={setView}/>
    </PageHeader>
    {view === "Overview" ? children : details}
  </>;
}
