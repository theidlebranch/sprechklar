import { PracticeRoom } from "../../../components/practice/practice-room";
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

  const last = turns.at(-1);
  const closed = last?.speaker === "partner" && last.check.closed;
  if (ended && !closed) redirect(`/session/${id}/report`);

  return (
    <PracticeRoom grammarId={spec.grammarId} plan={spec.plan} turns={turns} focus={spec.targetWords[0]}
      targets={spec.recallTargets?.map(target => target.label)} unit={spec.unit} lesson={spec.lesson}>
      <TextPractice id={id} ended={ended} turns={turns} savedPending={pending} />
    </PracticeRoom>
  );
}
