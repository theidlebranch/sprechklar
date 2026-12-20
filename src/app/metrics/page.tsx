import { PageContainer, PageHeader } from "../../components/layout/page-container";
import { getMetrics } from "../../server/metrics";
import { Dashboard } from "./dashboard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Metrics · Sprechklar" };

export default async function MetricsPage() {
  const metrics = await getMetrics().catch(() => null);
  return <PageContainer>
    <PageHeader title="Metrics" description="Model token usage" />
    {metrics ? <Dashboard {...metrics} /> : <p role="alert">Couldn’t load your usage. Refresh to try again.</p>}
  </PageContainer>;
}
