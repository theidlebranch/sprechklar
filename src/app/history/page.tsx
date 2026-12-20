import { History } from "lucide-react";
import { PageContainer } from "../../components/layout/page-container";
import { SessionHistory } from "./session-history";

export const dynamic = "force-dynamic";
export const metadata = { title: "History · Sprechklar" };

export default function HistoryPage() {
  return (
    <PageContainer className="history-page">
      <h1><History size={17} aria-hidden />History</h1>
      <SessionHistory />
    </PageContainer>
  );
}
