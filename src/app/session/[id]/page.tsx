import { speakingPartner } from "../../../lib/cast";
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
  if (ended) {
    // An edit or dispute can withdraw goal evidence after the farewell.
    const achieved = new Set(turns.flatMap(turn => turn.speaker === "partner" ? turn.check.achieved ?? [] : []));
    if (!closed || spec.plan?.goals.some((_, i) => !achieved.has(i))) redirect(`/session/${id}/report`);
  }

  return (
    <PracticeRoom grammarId={spec.grammarId} plan={spec.plan} turns={turns} focus={spec.targetWords[0]}
      targets={spec.recallTargets?.map(target => target.label)} unit={spec.unit} lesson={spec.lesson} open={Boolean(spec.open)}>
      <TextPractice id={id} ended={ended} turns={turns} savedPending={pending}
        partnerName={speakingPartner(spec.lesson, Boolean(spec.open))} />
    </PracticeRoom>
  );
}
