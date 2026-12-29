import { Download } from "lucide-react";
import { PageContainer, PageHeader } from "../../components/layout/page-container";
import { Forget } from "../settings/memory/forget";
import { resolveLearnerId } from "../../server/access";
import { usingDatabase } from "../../server/db/client";
import { readMemory } from "../../server/memory-v1/storage";
import { MemoryBrowser } from "./browser";
import { memoryBoard } from "./board";
import { installed } from "../../server/memory-v1/boundaries";

export const dynamic = "force-dynamic";
export const metadata = { title: "Memory · Sprechklar" };

export default async function MemoryPage() {
  const learner = await resolveLearnerId();
  const memory = await usingDatabase(async db =>
    await db.transaction(installed) ? readMemory(db, learner) : null
  ).catch(() => null);
  return (
    <PageContainer>
      <PageHeader title="Memory">
        <div className="flex items-center gap-3">
          <Forget />
          <a href="/settings/memory/export" download aria-label="Export learning memory" title="Export learning memory"
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-solid border-line bg-surface text-muted hover:bg-wash hover:text-ink">
            <Download size={16} aria-hidden />
          </a>
        </div>
      </PageHeader>
      {memory ? <MemoryBrowser {...memoryBoard(memory)} /> :
        <p role="alert">Memory is unavailable. Check the database connection and migration 0012.</p>}
    </PageContainer>
  );
}
