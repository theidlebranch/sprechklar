import { LearningPatterns } from "../learning-patterns";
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
import { Dashboard } from "./dashboard";
import { Nerd } from "./nerd";
import { EmptyState } from "../../components/ui/foundations";
import "./progress.css";
import { durationLabel, suggested, progressSummary } from "./progress";
import { outcomeOrder, outcomes, recallSummary } from "./recall";

export const metadata = { title: "Progress · Sprechklar" };
export const dynamic = "force-dynamic";

function MetricLabel({ name, description }: { name: string; description: string }) {
  return (
    <dt>
      <span>{name}</span>
      <Tooltip>
        <TooltipTrigger type="button" className="progress-help p-1 min-h-[1.65rem] min-w-[1.65rem] border-0 rounded-full cursor-help" aria-label={`About ${name}`}>
          <CircleHelp size={15} aria-hidden />
        </TooltipTrigger>
        <TooltipContent className="tooltip max-w-[min(17rem,_85vw)] leading-[1.5] text-pretty" side="top">{description}</TooltipContent>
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
  const last = sessions[0];
  const timed = sessions.filter(s => s.activeMs !== null);
  const active = timed.length ? timed.reduce((n,s) => n + s.activeMs!, 0) : null;
  const goal = activity.weeklyGoal;
  const history = <>
      <div className="flex items-center justify-between"><h2>Recent conversations</h2><Link href="/history">Full history →</Link></div>
      {!sessions.length && <EmptyState title="No conversations yet" description="Finish a conversation to see your report here."/>}
      <ul className="progress-sessions">
        {sessions.slice(0, 5).map(session => <li key={session.id}>
          <time>{session.day}</time>
          {session.hasReport || session.transcriptDeleted ? <Link href={`/session/${session.id}/report`}>
            {session.title}{session.transcriptDeleted && " · Transcript deleted"} →
          </Link> : <span>{session.title} · Report unavailable</span>}
          <small>{durationLabel(session.activeMs)} active</small>
        </li>)}
      </ul>
      <PracticeHistory {...followUp(sessions, await loadCurriculum(), activity.dismissed)} dismissed={activity.dismissed} />
        {targets.length > 0 && (
          <section className="progress-recall [grid-column:1_/_-1]" aria-labelledby="recall">
            <h2 id="recall">Vocabulary recall</h2>
            <p className="progress-caption mt-[.45rem]">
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
  </>;
  return <PageContainer className="progress-page">
    <Dashboard initial={activity.reportMode} history={history} nerd={<>
      <Nerd sessions={sessions} exposure={summary.exposure}/>
      <LearningPatterns table/>
    </>}>
      <section className="overview-stats">
        <dl className="progress-stats grid grid-cols-4" aria-label="All time">
          <div><MetricLabel name="Speaking time" description={`Active speaking and typing time from ${timed.length} timed conversations. Older sessions without timing are excluded.`}/>
            <dd>{durationLabel(active)}</dd></div>
          <div><dt>Conversations</dt><dd>{sessions.length}</dd></div>
          <div><MetricLabel name="Phrases used" description="Different phrases from the Essentials collection used in your saved replies."/>
            <dd>{summary.used} <small>of {essentials.length}</small></dd></div>
          <div><MetricLabel name="Words used" description="Each spelling counts once: gehe and ging are two forms of gehen."/>
            <dd>{summary.words}</dd></div>
        </dl>
        <Link href="/settings#weekly" className="weekly-goal">
          {summary.week} of {goal} {goal === 1 ? "conversation" : "conversations"} this week
          <progress aria-label="Weekly goal" value={Math.min(goal,summary.week)} max={goal}/>
        </Link>
      </section>
      <div className="insights">
        <Essentials groups={summary.groups} used={summary.used} choices={suggested(summary.groups,last)}
          level={last?.level ?? "A1"} topic={last?.title ?? "Getting to know someone"} suggestions={activity.personalWords.map(w => w.label)}/>
        {summary.wordDays >= 2 ? <Growth daily={summary.daily}/> :
          <section><h2>Vocabulary growth</h2><EmptyState title="Watch your vocabulary grow"
            description="Practise on two different days to see how many words you use and reuse."/></section>}
        <Activity days={summary.days}/>
      </div>
    </Dashboard>
  </PageContainer>;
}
