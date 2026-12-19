"use client";

import { useState } from "react";
import { PageContainer } from "../../../components/layout/page-container";
import { Select } from "../../../components/ui/controls";
import { Card, Chip, Drawer, EmptyState, PageHeader, ProgressDots, SegmentedControl, StatCard, StatusBadge, states } from "../../../components/ui/foundations";
import { StartSetup } from "../../../components/ui/start-setup";
import type { SessionSetup } from "../../../components/ui/setup";

const scenarios = [
  { value: "cafe", label: "Order at a café" },
  { value: "station", label: "Buy a train ticket" },
];
const progress = Object.keys(states) as (keyof typeof states)[];

export default function Preview() {
  const [scenario, choose] = useState("cafe");
  const [period, change] = useState("Week");
  const [session, start] = useState<SessionSetup>();
  return <PageContainer className="preview-page max-w-256 grid gap-6">
    <PageHeader title="Practice components" description="Sample My words data. Start previews the setup without creating a session."
      action={<Drawer trigger="View progress key" title="Learning progress">
        {progress.map(state => <p key={state}><StatusBadge state={state} /></p>)}
      </Drawer>} />
    <div className="grid gap-4 grid-cols-[repeat(auto-fit,_minmax(min(100%,_22rem),_1fr))]">
      <Card className="overflow-hidden">
        <div className="actions"><Chip>A1</Chip><h2>Session setup</h2></div>
        <Select label="Scenario" options={scenarios} value={scenario} onChange={value => { choose(value); start(undefined); }} />
        <StartSetup userId="preview" scenarioId={scenario} myWords={["der Kaffee", "die Milch", "der Zug", "die Fahrkarte"]}
          grammar={[{ id: "dative", label: "Dative" }, { id: "accusative", label: "Accusative" }]} onStart={start} />
      </Card>
      <Card>
        {session ? <><h3>Session setup object</h3><pre>{JSON.stringify(session, null, 2)}</pre></>
          : <EmptyState title="No session yet" description="Choose a scenario, customise it and press Start." />}
      </Card>
    </div>
    <SegmentedControl label="Time range" options={["Week", "Month"]} value={period} onChange={change} />
    <div className="grid gap-4 grid-cols-[repeat(auto-fit,_minmax(min(100%,_22rem),_1fr))]">
      <StatCard label="Scenarios practised" value={period === "Week" ? 4 : 9}>
        <ProgressDots progress={period === "Week" ? progress : [...progress, ...progress.slice(1), "confident"]} />
      </StatCard>
      <Card><h3>Learning progress</h3><div className="actions">
        {progress.map(state => <StatusBadge key={state} state={state} />)}
      </div></Card>
    </div>
  </PageContainer>;
}
