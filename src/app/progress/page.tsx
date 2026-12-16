import { PracticeHistory } from "../follow-up";
import { followUp } from "../../lib/follow-up";
import { loadCurriculum } from "../../server/curriculum";
import Link from "next/link";
import { CircleHelp } from "lucide-react";
import { PageContainer } from "../../components/layout/page-container";
import { essentials } from "../../lib/essentials";
import { getActivity } from "../../server/activity";
import { Activity, Essentials, Growth } from "./charts";
import { formatMinutes, progressSummary } from "./progress";
import { outcomeOrder, outcomes, recallSummary } from "./recall";
import styles from "./progress.module.css";

export const metadata = { title: "Progress · Sprechklar" };
export const dynamic = "force-dynamic";

export default async function Progress() {
  const activity = await getActivity();
  if (!activity) return (
    <PageContainer>
      <h1>Your progress</h1>
      <p role="alert">Practice history is unavailable. Try reloading this page.</p>
    </PageContainer>
  );
  const { sessions, today } = activity;
  const summary = progressSummary(today, sessions, essentials);
  const targets = recallSummary(sessions);
  return (
    <PageContainer className={styles.page}>
      <div className={styles.heading}>
        <h1>Your progress</h1>
        <Link href="/">Practise German →</Link>
      </div>
      {!sessions.length && <p className={styles.welcome}>Finish your first conversation to start tracking the words you use.</p>}
      <dl className={styles.stats} aria-label="All time">
        <div><dt>Conversations</dt><dd>{sessions.length}</dd></div>
        <div><dt>Minutes elapsed</dt><dd>{formatMinutes(summary.minutes)}</dd></div>
        <div><dt>Distinct word forms</dt><dd>{summary.words}</dd></div>
        <div><dt>Essentials used</dt><dd>{summary.used} <small>of {essentials.length}</small></dd></div>
      </dl>
      <p className={styles.caption}>Word forms, Essentials and recall use saved transcripts only. We leave out disputed messages until you edit them.</p>
      <details className={styles.explain}>
        <summary><CircleHelp size={16} aria-hidden /> How we count your practice</summary>
        <p>We count finished conversations with at least one message from you. Elapsed minutes include thinking, listening and waiting for replies. Dates follow Berlin time.</p>
        <p>We count distinct word forms from your submitted messages in saved transcripts, including typed edits. We ignore case and punctuation. For example, <i lang="de">gehe</i> and <i lang="de">ging</i> count separately.</p>
        <p>Essentials are a fixed set of {essentials.length} phrases for everyday tasks, like ordering with <i lang="de">Ich möchte …</i>. They stay the same across levels and decks. An expression matches when all its words appear in order, together in one sentence. We count each expression once per conversation, even if you repeat it. Prompted and corrected uses count too. “Without a cue” means you used the phrase at least once without your partner saying it immediately before you and without a saved correction changing it. This can suggest independent recall, but we can’t tell if you looked at a hint or whether every use was correct.</p>
        <p><Link href="/glossary#word-forms">Read the practice glossary →</Link></p>
      </details>
      <PracticeHistory {...followUp(sessions, await loadCurriculum(), activity.dismissed)} dismissed={activity.dismissed} />
      <div className={styles.panels}>
        <Growth daily={summary.daily} />
        <Essentials groups={summary.groups} />
        {targets.length > 0 && (
          <section className={styles.recall} aria-labelledby="recall">
            <h2 id="recall">Vocabulary recall</h2>
            <p className={styles.caption}>
              Each target counts at most once per conversation. We skip “Not used” if any message in that conversation is disputed.{" "}
              <Link href="/glossary#reuse-and-recall">How recall works</Link>
            </p>
            <ul>
              {targets.map(({ id, label, latest, counts }) => (
                <li key={id}>
                  <Link href={`/session/${latest}/report#recall`} title="View the latest report for this target">
                    <span lang="de">{label}</span> →
                  </Link>
                  <dl>
                    {outcomeOrder.map(outcome => counts[outcome] > 0 && (
                      <div key={outcome} data-outcome={outcome}>
                        <dt>{outcomes[outcome]}</dt>
                        <dd>{counts[outcome]}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ul>
          </section>
        )}
        <Activity days={summary.days} />
      </div>
    </PageContainer>
  );
}
