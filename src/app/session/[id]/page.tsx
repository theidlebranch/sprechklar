import { cache } from "react";
import { speakingPartner } from "../../../lib/cast";
import { PracticeRoom } from "../../../components/practice/practice-room";
import { notFound, redirect } from "next/navigation";
import { resolveLearnerId } from "../../../server/access";
import { ReportStatus } from "./report-status";
import { loadReport, loadPractice } from "../../../server/conversation/store";
import { TextPractice } from "./text-practice";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };
const getPractice = cache(async (id: string) => loadPractice(await resolveLearnerId(), id));

export async function generateMetadata({ params }: Props) {
  const practice = await getPractice((await params).id);
  return { title: practice?.spec.lesson.scenarioTitle || "German conversation" };
}

export default async function SessionPage({ params }: Props) {
  const { id } = await params;
  const practice = await getPractice(id);
  if (!practice) notFound();
  const { spec, ended, turns, pending } = practice;

  // A new classmate is a stranger until the introduction happens.
  const anonymous = spec.plan?.scene && spec.scenario === "language-course";
  const lesson = anonymous ? {
    ...spec.lesson,
    cast: spec.lesson.cast?.map(person => person.part === "partner" ? { ...person, name: "Classmate", role: "another student" } : person),
  } : spec.lesson;
  const last = turns.at(-1);
  const closed = last?.speaker === "partner" && last.check.closed;
  if (ended) {
    // An edit or dispute can withdraw goal evidence after the farewell.
    const achieved = new Set(turns.flatMap(turn => turn.speaker === "partner" ? turn.check.achieved ?? [] : []));
    if (!closed || spec.plan?.goals.some((_, i) => !achieved.has(i))) redirect(`/session/${id}/report`);
  }

  const report = ended ? await loadReport(await resolveLearnerId(), id) : null;
  return (
    <PracticeRoom grammarId={spec.grammarId} plan={spec.plan} turns={turns} focus={spec.targetWords[0]}
      targets={spec.recallTargets} unit={spec.unit} lesson={lesson} open={Boolean(spec.open)}>
      <TextPractice id={id} ended={ended} turns={turns} savedPending={pending}
        review={report && <ReportStatus id={id} conversation status={report.status} revision={report.revision} />}
        partnerName={speakingPartner(lesson, Boolean(spec.open))} />
    </PracticeRoom>
  );
}
