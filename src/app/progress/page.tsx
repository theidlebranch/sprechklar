import { PracticeHistory } from "../follow-up";
import { followUp } from "../../lib/follow-up";
import { loadCurriculum } from "../../server/curriculum";
import Link from "next/link";
import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip";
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

function MetricLabel({ name, description }: { name: string; description: string }) {
  return (
    <dt>
      <span>{name}</span>
      <Tooltip>
        <TooltipTrigger type="button" className={styles.help} aria-label={`About ${name}`}>
          <CircleHelp size={15} aria-hidden />
        </TooltipTrigger>
        <TooltipContent className={`tooltip ${styles.hint}`} side="top">{description}</TooltipContent>
      </Tooltip>
    </dt>
  );
}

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
      <h1>Your progress</h1>
      {!sessions.length && <p className={styles.welcome}>Finish your first conversation to start tracking the words you use.</p>}
      <dl className={styles.stats} aria-label="All time">
        <div><dt>Conversations</dt><dd>{sessions.length}</dd></div>
        <div><dt>Minutes elapsed</dt><dd>{formatMinutes(summary.minutes)}</dd></div>
        <div>
          <MetricLabel name="Distinct word forms" description="Each spelling in your saved replies counts once. “Gehe” and “ging” count separately." />
          <dd>{summary.words}</dd>
        </div>
        <div>
          <MetricLabel name="Essentials used" description="Different phrases from the Essentials collection you’ve used in saved replies." />
          <dd>{summary.used} <small>of {essentials.length}</small></dd>
        </div>
      </dl>
      <PracticeHistory {...followUp(sessions, await loadCurriculum(), activity.dismissed)} dismissed={activity.dismissed} />
      <div className={styles.panels}>
        <Growth daily={summary.daily} />
        <Essentials groups={summary.groups} />
        {targets.length > 0 && (
          <section className={styles.recall} aria-labelledby="recall">
            <h2 id="recall">Vocabulary recall</h2>
            <p className={styles.caption}>
              Each target counts once per conversation.{" "}
              <Link href="/about#reuse-and-recall">How recall works</Link>
            </p>
            <ul>
              {targets.map(({ id, label, latest, counts }) => (
                <li key={id}>
                  <Link href={`/session/${latest}/report#transcript`} title="View the latest report for this target">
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
