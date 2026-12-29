import { hosted } from "../server/beta";
import { usingDatabase } from "../server/db/client";
import { readModelSettings } from "../server/settings/model-settings";
import { OpenPractice } from "./open-practice";
import { followUp } from "../lib/follow-up";
import { PracticeDraft } from "./practice-draft";
import { PageContainer, PageHeader } from "../components/layout/page-container";
import { loadCurriculum } from "../server/curriculum";
import { lessonProgress, scenarioProgress } from "./lesson-progress";
import Link from "next/link";
import { getActivity } from "../server/activity";
import { PracticeBrowser, type Topic } from "./practice-browser";
import { calendarWeek } from "./today";
import { grammarTopic, grammarTopics, practiceChoices } from "../lib/grammar";

export type PracticeQuery = Promise<Record<string, string | string[] | undefined>>;

export async function PracticeHome({ view, searchParams }: {
  view: "today" | "practice"; searchParams: PracticeQuery;
}) {
  const [units, activity, query] = await Promise.all([loadCurriculum(), getActivity(), searchParams]);
  const configured = hosted() ? await usingDatabase(readModelSettings).then(s => s.keyConfigured).catch(() => null) : true;
  if (configured === null) return <PageContainer>
    <PageHeader title="Today" />
    <p role="alert">We couldn’t load your saved settings. Try again shortly.</p>
    <Link href="/">Reload Today</Link>
  </PageContainer>;
  if (!configured) {
    return <PageContainer className="today-page">
      <PageHeader title="Welcome to Sprechklar" />
      <section className="today-setup max-w-156 mt-8 bg-surface border border-solid border-line p-8 rounded-card">
        <h2>Start your first conversation</h2>
        <p>Connect your OpenRouter account, then pick a topic and practise in German. You can type or use your microphone.</p>
        <p>We save your submitted messages and reports. Your browser may process dictation online. Sprechklar doesn’t store audio.</p>
        <Link href="/settings">Set up my API key →</Link>
      </section>
    </PageContainer>;
  }
  if (view === "practice") {
    const topic = grammarTopic(typeof query.topic === "string" ? query.topic : undefined);
    const grammar = query.tab === "grammar" || !!topic;
    const level = topic?.level ?? (query.level === "A2" || query.level === "B1" ? query.level : "A1");
    const history = activity?.sessions ?? [];
    const situations = practiceChoices(units).filter(choice => choice.level === level);
    const topics: Topic[] = grammar
      ? grammarTopics.filter(item => item.level === level).map(item => {
          const attempts = history.filter(session => session.grammarId === item.id);
          const choices = situations.filter(choice => item.practice?.scenarios.includes(choice.scenarioId))
            .map(({ scenarioId: id, title, unitId }) => ({ id, title, unitId }));
          return {
            id: item.id, number: item.id.slice(-2), title: item.title, group: item.group,
            german: item.german, objective: item.objective, goal: item.practice?.point ?? item.objective, example: item.example,
            scenarios: choices.length ? scenarioProgress(choices, attempts).scenarios : [],
          };
        })
      : units.filter(unit => unit.level === level).map((unit, index) => ({
          id: unit.id, number: String(unit.chapter ?? index + 1).padStart(2, "0"),
          title: unit.title, group: unit.section ?? level + " lessons", goal: unit.canDo,
          scenarios: lessonProgress(unit, history).scenarios,
        }));
    const selected = typeof query.topic === "string" ? query.topic : undefined;
    return <PageContainer className="practice-library">
      {!activity && <p role="alert">Practice history is unavailable. Showing default scenarios.</p>}
      <PracticeBrowser key={level + grammar + selected} {...{ topics, level, grammar, selected }} tracking={!!activity} />
    </PageContainer>;
  }
  const draft = typeof query.practise === "string"
    ? followUp(activity?.sessions ?? [], units, activity?.dismissed).sequences.find(item => item.key === query.practise)
    : undefined;
  const week = activity && calendarWeek(activity.today, activity.sessions);
  const completed = week?.reduce((sum, item) => sum + item.count, 0) ?? 0;
  const weeklyProgress = activity && week && (
    <section className="week-strip" aria-label="This week">
      <span>{week.filter(day => day.count).length} of {week.length} days this week</span>
      <Link href="/settings#weekly">
        {completed > activity.weeklyGoal
          ? `${completed} conversations · Goal ${activity.weeklyGoal}`
          : `${completed} of ${activity.weeklyGoal} ${activity.weeklyGoal === 1 ? "conversation" : "conversations"}`}
      </Link>
      <div>
        {week.map(({ day, count }) => <span key={day} role="img" aria-label={day + ": " + count}
          title={day + ": " + count} className={count ? "bg-sage" : "bg-line"} />)}
      </div>
    </section>
  );
  return (
    <PageContainer className="today-page today-home">
      <PageHeader title={draft ? "Today" : "What do you want to talk about?"} />
      {!activity && <p role="alert">Practice history is unavailable.</p>}
      {query.practise && !draft && <p role="status">This suggestion is no longer available. Choose another conversation below.</p>}
      {draft ? <>
        <div id="draft"><PracticeDraft sequence={draft} units={units} /></div>
        {weeklyProgress}
      </> : <OpenPractice saved={activity?.saved ?? []}>{weeklyProgress}</OpenPractice>}
    </PageContainer>
  );
}
