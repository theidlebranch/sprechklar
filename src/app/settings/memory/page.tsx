import Link from "next/link";
import { PageContainer } from "../../../components/layout/page-container";
import { LearningPatterns } from "../../learning-patterns";

export const dynamic = "force-dynamic";
export const metadata = { title: "Memory · Sprechklar" };

export default function MemoryPage() {
  return (
    <PageContainer className="settings-shell">
      <Link href="/settings">← Settings</Link>
      <h1>What Alex remembers about your German</h1>
      <p className="mt-3 text-muted">
        These patterns come from your submitted messages. You can forget them without deleting your conversations.
      </p>
      <LearningPatterns manage />
    </PageContainer>
  );
}
