import { goalSource } from "../../lib/schemas/session";
import { reportLearningFailure } from "../monitoring";
import { goalProgress } from "./goals";
import { publishMemory } from "../memory";
import { acceptedFinding, correctionKey } from "./learning";
import { and, eq } from "drizzle-orm";
import { Feedback, type FeedbackAction } from "../../lib/schemas/feedback";
import { CheckResult } from "../../lib/schemas/session";
import { usingDatabase, type Transaction } from "../db/client";
import { observations, sessionAnalytics, sessions, turns } from "../db/schema";
import { PracticeError } from "../errors";
import { activeModel } from "../settings/model-settings";
import { applyFeedback, recheck, related } from "./feedback";
import { reportMetrics, reportTranscript } from "./report";
import { completedGoals, lockSession, readSpec, sessionTurns } from "./store";

function stale() {
  return new PracticeError(409, "REPORT_CHANGED", "This report has changed. Refresh it and try again.");
}

async function current(tx: Transaction, learner: string, id: string, input: FeedbackAction) {
  const session = await lockSession(tx, learner, id);
  if (!session.endedAt || (session.transcriptDeletedAt && input.action !== "deleteSession")) throw stale();
  const [report] = await tx.select().from(sessionAnalytics).where(eq(sessionAnalytics.sessionId, id));
  if ((report?.revision ?? 0) !== input.revision) throw stale();
  return { session, report };
}

const at = (id: string, index: number) => and(eq(turns.sessionId, id), eq(turns.index, index));

export async function changeReport(learner: string, id: string, input: FeedbackAction) {
  const revision = input.revision + 1;
  const claim = await usingDatabase(db => db.transaction(async tx => {
    const { session, report } = await current(tx, learner, id, input);
    if (input.action === "deleteSession") {
      await tx.delete(sessions).where(eq(sessions.id, id));
      return;
    }
    const spec = readSpec(session);
    const rows = await sessionTurns(tx, id);
    if (input.action === "deleteTranscript") {
      const { version, learnerTurns, sentences, distinctWords } = report?.metrics ?? reportMetrics(rows);
      const values = {
        revision, metrics: { version, learnerTurns, sentences, distinctWords, ...goalProgress(spec.plan?.goals ?? [], completedGoals(rows)) },
        analysis: null, feedback: null, lease: null, status: "empty" as const,
      };
      await tx.delete(turns).where(eq(turns.sessionId, id));
      await tx.update(sessions).set({ transcriptDeletedAt: new Date().toISOString() }).where(eq(sessions.id, id));
      await tx.insert(sessionAnalytics).values({ sessionId: id, ...values })
        .onConflictDoUpdate({ target: sessionAnalytics.sessionId, set: values });
      return;
    }

    const { turnIndex } = input;
    const turn = rows.find(row => row.index === turnIndex && row.speaker === "learner");
    if (!turn || (turn.disputed && input.action !== "edit")) throw stale();
    const feedback = Feedback.parse(report?.feedback ?? {});
    const analysis = report?.analysis ?? null;
    if (input.action === "recheck") {
      const eligible = input.said ? feedback.dismissed.some(item => item.turnIndex === turnIndex
        && input.said === item.said && input.better === item.better) : feedback.edited.includes(turnIndex);
      if (!eligible || feedback.suggestion) throw stale();
      return { input, rows: reportTranscript(rows), level: spec.lesson.level, generate: await activeModel(tx, { sessionId: id, operation: "recheck" }) };
    }

    const partner = rows.find(row => row.index === turnIndex + 1 && row.speaker === "partner");
    const check = partner?.check && CheckResult.parse(partner.check);
    if (input.action === "dismiss") {
      const matches = (item: { said: string; better: string }) =>
        item.said === input.said && item.better === input.better;
      if (!analysis?.mistakes.some(item => item.turnIndex === turnIndex && matches(item))
        && !check?.goalCorrections?.some(matches)) throw stale();
      if (check) check.goalCorrections = check.goalCorrections?.filter(item => !related({ ...item, turnIndex }, input));
    }
    if (input.action === "edit" || input.action === "dispute") {
      turn.disputed = input.action === "dispute";
      if (input.action === "edit") turn.text = input.text;
      await tx.update(turns).set({ text: turn.text, disputed: turn.disputed }).where(at(id, turnIndex));
      for (const reply of rows) {
        if (reply.speaker !== "partner" || !reply.check) continue;
        const saved = CheckResult.parse(reply.check);
        const affected = new Set(saved.achieved?.filter(goal => goalSource(saved, reply.index, goal) === turnIndex));
        if (!affected.size) continue;
        saved.achieved = saved.achieved?.filter(goal => !affected.has(goal));
        saved.goalSources = saved.goalSources?.filter(item => !affected.has(item.goal));
        saved.goalCorrections = saved.goalCorrections?.filter(item => !affected.has(item.goal));
        await tx.update(turns).set({check: saved}).where(at(id, reply.index));
      }
    } else if (check && partner) await tx.update(turns).set({ check }).where(at(id, partner.index));

    const next = applyFeedback(analysis, feedback, input);
    const source = and(eq(observations.sessionId,id),eq(observations.turnIndex,turnIndex));
    if (input.action === "edit" || input.action === "dispute") await tx.delete(observations).where(source);
    if (input.action === "dismiss") await tx.delete(observations).where(and(source,eq(observations.correctionKey,correctionKey(input))));
    if (input.action === "accept" && feedback.suggestion) {
      const findings = acceptedFinding(feedback.suggestion);
      const ended = session.endedAt;
      if (ended && findings.length) {
        try {
          await tx.transaction(inner=>publishMemory(inner,learner,id,ended,findings,"append"));
        } catch (error) {
          reportLearningFailure("persistence", { attempted: findings.length }, error);
          if (next.analysis) {
            next.analysis.memoryIncomplete = true;
            next.analysis.memoryIssue = "storage";
          }
        }
      }
      const items = await tx.select().from(observations).where(source);
      for (const item of items) {
        if (!item.correctionKey && related({turnIndex,said:item.evidence},feedback.suggestion))
          await tx.delete(observations).where(eq(observations.id,item.id));
      }
    }
    const metrics = reportMetrics(rows, spec.recallTargets, next.analysis?.mistakes);
    const eligible = rows.some(row => row.speaker === "learner" && !row.disputed && !next.feedback.edited.includes(row.index));
    const status = report?.status === "ready" || !eligible ? "ready" : "failed";
    const values = { ...next, revision, metrics, lease: null, status } as const;
    await tx.insert(sessionAnalytics).values({ sessionId: id, ...values })
      .onConflictDoUpdate({ target: sessionAnalytics.sessionId, set: values });
  }));

  if (!claim) return;
  // Never hold a database lock during a model call. An intervening decision wins.
  let sent = false;
  const suggestion = await recheck(claim.rows, claim.level, claim.input, async messages => {
    // Don't resend stale wording if an edit or erasure raced malformed output.
    if (sent) await usingDatabase(db => db.transaction(tx => current(tx, learner, id, input)));
    sent = true;
    return claim.generate(messages);
  });
  await usingDatabase(db => db.transaction(async tx => {
    const { report } = await current(tx, learner, id, input);
    if (!report) throw stale();
    const feedback = { ...Feedback.parse(report.feedback), checked: claim.input.turnIndex, suggestion };
    await tx.update(sessionAnalytics).set({ revision, feedback, lease: null,
      status: report.status === "running" ? "failed" : report.status,
    }).where(eq(sessionAnalytics.sessionId, id));
  }));
}
