import { notFound } from "next/navigation";
import { PageContainer, PageHeader } from "../../../components/layout/page-container";
import { decisionModel, recommendedModel } from "../../../lib/settings/model-options";
import { periods } from "../../../server/metrics";
import { Dashboard } from "../dashboard";

export const dynamic = "force-dynamic";

export default function Preview() {
  if (process.env.NODE_ENV !== "development") notFound();
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());
  const rows = Array.from({ length: Math.max(...periods) }, (_, i) => {
    const date = new Date(today);
    date.setUTCDate(date.getUTCDate() - i);
    const turns = (i * 17 + 13) % 29;
    if (!turns || i % 9 === 4) return [];
    function sample(operation: string, input: number, output: number, model = recommendedModel.id as string) {
      return { operation, calls: turns, durations: Array.from({length: turns}, (_, n) => 320 + n * 45), input, output, cached: Math.floor(input * .35), model,
        provider: model.split("/")[0]!, day: date.toISOString().slice(0, 10) };
    }
    return [
      sample("Chat replies", turns * 640, turns * 85),
      sample("Goal checks", turns * 280, turns * 16, decisionModel.id),
      sample("Session feedback & memory", turns * 210, turns * 102),
      ...(i % 3 ? [] : [sample("Simplified replies", 512, 46)]),
      ...(i % 5 ? [] : [sample("Correction rechecks", 740, 128)]),
      ...(i % 13 ? [] : [sample("Model tests", 32, 18, decisionModel.id)]),
    ];
  }).flat();
  return <PageContainer>
    <PageHeader title="Metrics" description="Sample data · Local preview"><a href="/metrics">View actual usage</a></PageHeader>
    <Dashboard today={today} periods={periods} rows={rows} />
  </PageContainer>;
}
