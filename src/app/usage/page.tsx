import { PageContainer, PageHeader } from "../../components/layout/page-container";
import { getMetrics } from "../../server/metrics";
import { Dashboard } from "./dashboard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Usage · Sprechklar" };

export default async function UsagePage() {
  const metrics = await getMetrics().catch(() => null);
  return <PageContainer className="usage-page">
    {metrics ? <Dashboard {...metrics} /> : <><PageHeader title="Usage"/><p role="alert">Couldn’t load your usage. Refresh to try again.</p></>}
  </PageContainer>;
}
