import { PageContainer } from "../../../components/layout/page-container";
import { notFound, redirect } from "next/navigation";
import { resolveLearnerId } from "../../../server/access";
import { loadPractice } from "../../../server/conversation/store";
import { TextPractice } from "./text-practice";

export const dynamic = "force-dynamic";

export default async function SessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const learner = await resolveLearnerId();
  const practice = await loadPractice(learner, id);
  if (!practice) notFound();
  const { spec, ended, turns, pending } = practice;

  if (ended) redirect(`/session/${id}/report`);

  return (
    <PageContainer className="practice-shell">
      <p className="practice-level">{spec.lesson.level} · {spec.lesson.title}</p>
      <h1>{spec.lesson.scenarioTitle}</h1>
      <p className="practice-role">You are {spec.lesson.learnerRole}. Your partner is {spec.lesson.partnerRole}.</p>
      {spec.lesson.task && <p className="practice-role"><strong>Your task</strong> · {spec.lesson.task}</p>}
      {spec.lesson.grammarNote && (
        <details>
          <summary>Grammar hint</summary>
          <p className="practice-role">{spec.lesson.grammarNote}</p>
        </details>
      )}
      <TextPractice id={id} ended={ended} turns={turns} savedPending={pending} />
    </PageContainer>
  );
}
