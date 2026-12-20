import { PageContainer, PageHeader } from "../../components/layout/page-container";
import { SessionHistory } from "./session-history";

export const dynamic = "force-dynamic";
export const metadata = { title: "History · Sprechklar" };

export default function HistoryPage() {
  return (
    <PageContainer>
      <PageHeader title="History" />
      <SessionHistory />
    </PageContainer>
  );
}
