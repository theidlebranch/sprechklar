import { Download } from "lucide-react";
import { PageContainer, PageHeader } from "../../components/layout/page-container";
import { LearningPatterns } from "../learning-patterns";

export const dynamic = "force-dynamic";
export const metadata = { title: "Memory · Sprechklar" };

export default function MemoryPage() {
  return (
    <PageContainer>
      <PageHeader title="What Sprechklar remembers about your German">
        <a href="/settings/memory/export" download aria-label="Export learning memory" title="Export learning memory"
          className="grid size-9 shrink-0 place-items-center rounded-lg border border-solid border-line bg-surface text-muted hover:bg-wash hover:text-ink">
          <Download size={16} aria-hidden />
        </a>
      </PageHeader>
      <p className="text-muted">
        These patterns come from your submitted messages. You can forget them without deleting your conversations.
      </p>
      <LearningPatterns manage />
    </PageContainer>
  );
}
