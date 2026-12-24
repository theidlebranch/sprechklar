import { hosted } from "../server/beta";
import { usingDatabase } from "../server/db/client";
import { readModelSettings } from "../server/settings/model-settings";
import { OpenPractice } from "./open-practice";
import { followUp } from "../lib/follow-up";
import { PracticeDraft } from "./practice-draft";
import { ChevronDown } from "lucide-react";
import { PageContainer, PageHeader } from "../components/layout/page-container";
import { loadCurriculum } from "../server/curriculum";
import { lessonProgress, scenarioProgress } from "./lesson-progress";
import Link from "next/link";
import { getActivity } from "../server/activity";
import { LessonPicker, LevelBrowser } from "./lesson-picker";
import { calendarWeek } from "./today";
import { grammarTopic, grammarTopics, practiceChoices } from "../lib/grammar";
import { GrammarCatalogue } from "./grammar-catalogue";

export type PracticeQuery = Promise<Record<string, string | string[] | undefined>>;

export async function PracticeHome({ view, searchParams }: {
  view: "today" | "grammar" | "lessons"; searchParams: PracticeQuery;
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
      <section className="today-setup max-w-156 mt-8 bg-surface border border-solid border-line p-8 rounded-2xl">
        <h2>Start your first conversation</h2>
        <p>Connect your OpenRouter account, then pick a topic and practise in German. You can type or use your microphone.</p>
        <p>We save your submitted messages and reports. Your browser may process dictation online. Sprechklar doesn’t store audio.</p>
        <Link href="/settings">Set up my API key →</Link>
      </section>
    </PageContainer>;
  }
  if (view === "grammar") {
    const situations = practiceChoices(units);
    const topic = grammarTopic(typeof query.topic === "string" ? query.topic : undefined);
    const level = topic?.level ?? (query.level === "A2" || query.level === "B1" ? query.level : "A1");
    return (
      <PageContainer className="today-page">
        {!activity && <p role="alert">Practice history is unavailable. Showing default scenarios.</p>}
        <GrammarCatalogue key={topic?.id ?? level} level={level} selected={topic?.id}
          topics={grammarTopics.filter(item => item.level === level).map(item => {
            const attempts = activity?.sessions.filter(session => session.grammarId === item.id);
            const choices = situations.filter(choice => choice.level === level && item.practice?.scenarios.includes(choice.scenarioId))
              .map(({ scenarioId: id, title, unitId }) => ({ id, title, unitId }));
            return {
              ...item, count: attempts?.length,
              progress: choices.length ? scenarioProgress(choices, attempts ?? []) : undefined,
            };
          })} />
      </PageContainer>
    );
  }
  if (view === "lessons") {
    const history = activity?.sessions ?? [];
    const byLevel = Map.groupBy(units, unit => unit.level);
    return <PageContainer className="today-page">
      {!activity && <p role="alert">Practice history is unavailable. Showing default scenarios.</p>}
      <LevelBrowser levels={Array.from(byLevel, ([level, units]) => {
        const lessons = units.map((unit, index) => ({
          ...lessonProgress(unit, history), tracking: !!activity, id: unit.id, title: unit.title,
          goal: unit.canDo, chapter: unit.chapter ?? index + 1, section: unit.section,
        }));
        const groups = Map.groupBy(lessons, item => item.section);
        return { level, content: Array.from(groups, ([section, group], index) =>
          <details className="chapter-group today-group border-t border-line" key={section ?? level}
            open={index === 0}>
            <summary>
              <span>{group[0]?.chapter}–{group.at(-1)?.chapter}</span>
              <div>{section ?? level + " lessons"}
                <small className="block text-muted font-normal">{activity ?
                  group.filter(item => item.tried).length + " of " + group.length + " lessons practised" : "Progress unavailable"}</small>
              </div>
              <ChevronDown size={17} aria-hidden />
            </summary>
            <ul className="today-list grid items-start grid-cols-2 gap-4 pb-6">
              {group.map(lesson => <LessonPicker key={lesson.id} lesson={lesson} />)}
            </ul>
          </details>) };
      })} />
    </PageContainer>;
  }
  const draft = typeof query.practise === "string"
    ? followUp(activity?.sessions ?? [], units, activity?.dismissed).sequences.find(item => item.key === query.practise)
    : undefined;
  const week = activity && calendarWeek(activity.today, activity.sessions);
  return (
    <PageContainer className="today-page today-home">
      <PageHeader title={draft ? "Today" : "Create your own conversation"} />
      {!activity && <p role="alert">Practice history is unavailable.</p>}
      {query.practise && !draft && <p role="status">This suggestion is no longer available. Choose another conversation below.</p>}
      {draft ? <div id="draft"><PracticeDraft sequence={draft} units={units} /></div> : <OpenPractice saved={activity?.saved ?? []} />}
      {activity && week && <section className="week-strip" aria-label="This week">
        <strong>This week</strong>
        <div className="flex gap-2">
          {week.map(({ day, count }) => <span key={day} role="img" aria-label={day + ": " + count}
            title={day + ": " + count} className={count ? "bg-sage" : "bg-line"} />)}
        </div>
        <Link href="/settings#weekly">{week.reduce((sum, item) => sum + item.count, 0)} of {activity.weeklyGoal} {activity.weeklyGoal === 1 ? "conversation" : "conversations"} this week</Link>
      </section>}
    </PageContainer>
  );
}
