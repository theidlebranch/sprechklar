import { hosted } from "../server/beta";
import { usingDatabase } from "../server/db/client";
import { readModelSettings } from "../server/settings/model-settings";
import { OpenPractice } from "./open-practice";
import { followUp } from "../lib/follow-up";
import { draftHref } from "./follow-up";
import { PracticeDraft } from "./practice-draft";
import { ChevronDown } from "lucide-react";
import { PageContainer } from "../components/layout/page-container";
import { loadCurriculum } from "../server/curriculum";
import { lessonProgress, scenarioProgress } from "./lesson-progress";
import { resolveLearnerId } from "../server/access";
import { ScenarioPicker, LessonPicker, LevelBrowser } from "./lesson-picker";
import { LessonArt } from "./art/lesson-art";
import Link from "next/link";
import { getActivity } from "../server/activity";
import { learningHistory } from "../server/memory";
import { calendarWeek, recurringTopic, todaySummary } from "./today";
import { grammarTopic, grammarTopics, practiceChoices } from "../lib/grammar";
import { GrammarCatalogue } from "./grammar-catalogue";

export type PracticeQuery = Promise<Record<string, string | string[] | undefined>>;

export async function PracticeHome({ view, searchParams }: {
  view: "today" | "grammar" | "lessons"; searchParams: PracticeQuery;
}) {
  const [units, activity, query] = await Promise.all([loadCurriculum(), getActivity(), searchParams]);
  const configured = hosted() ? await usingDatabase(readModelSettings).then(s => s.keyConfigured).catch(() => null) : true;
  if (configured === null) return <PageContainer>
    <h1>Today</h1>
    <p role="alert">We couldn’t load your saved settings. Try again shortly.</p>
    <Link href="/">Reload Today</Link>
  </PageContainer>;
  if (!configured) {
    return <PageContainer className="today-page">
      <h1>Welcome to Sprechklar</h1>
      <section className="today-setup max-w-156 mt-8 bg-surface border border-solid border-line p-8 rounded-2xl">
        <h2>Start your first conversation</h2>
        <p>Connect your OpenRouter account, then pick a topic and practise in German. You can type or use your microphone.</p>
        <p>We save your submitted messages and reports. Your browser may process dictation online. Sprechklar doesn’t store audio.</p>
        <Link href="/settings">Set up my API key →</Link>
      </section>
    </PageContainer>;
  }
  const { next, sequences } = followUp(activity?.sessions ?? [], units, activity?.dismissed);
  const words = <datalist id="lesson-words">
    {[...new Set(activity?.sessions.flatMap(session => session.words))].map(word => <option key={word} value={word} />)}
  </datalist>;
  if (view === "grammar") {
    const situations = practiceChoices(units);
    const topic = grammarTopic(typeof query.topic === "string" ? query.topic : undefined);
    const level = topic?.level ?? (query.level === "A2" || query.level === "B1" ? query.level : "A1");
    return (
      <PageContainer className="today-page">
        {!activity && <p role="alert">Practice history is unavailable. Showing default scenarios.</p>}
        <GrammarCatalogue key={topic?.id ?? level} userId={await resolveLearnerId()} level={level} selected={topic?.id}
          topics={grammarTopics.filter(item => item.level === level).map(item => {
            const attempts = activity?.sessions.filter(session => session.grammarId === item.id);
            const choices = situations.filter(choice => choice.level === level && item.practice?.scenarios.includes(choice.scenarioId))
              .map(({ scenarioId: id, title, unitId }) => ({ id, title, unitId }));
            return {
              ...item, suggested: item.id === next?.grammarId, count: attempts?.length,
              progress: choices.length ? scenarioProgress(choices, attempts ?? []) : undefined,
            };
          })} />
        {words}
      </PageContainer>
    );
  }
  if (view === "lessons") {
    const userId = await resolveLearnerId();
    const history = activity?.sessions ?? [];
    const byLevel = Map.groupBy(units, unit => unit.level);
    return <PageContainer className="today-page">
      {!activity && <p role="alert">Practice history is unavailable. Showing default scenarios.</p>}
      <LevelBrowser levels={Array.from(byLevel, ([level, units]) => {
        const lessons = units.map((unit, index) => ({
          ...lessonProgress(unit, history), tracking: !!activity, id: unit.id, title: unit.title,
          goal: unit.canDo, chapter: unit.chapter ?? index + 1, section: unit.section,
        }));
        const recommended = lessons.find(item => !item.tried) ??
          lessons.find(item => !item.next.count) ?? lessons[0];
        const groups = Map.groupBy(lessons, item => item.section);
        return { level, content: Array.from(groups, ([section, group]) =>
          <details className="chapter-group today-group border-t border-line" key={section ?? level}
            open={group.some(item => item === recommended)}>
            <summary>
              <span>{group[0]?.chapter}–{group.at(-1)?.chapter}</span>
              <div>{section ?? level + " lessons"}
                <small className="block text-muted font-normal">{activity ?
                  group.filter(item => item.tried).length + " of " + group.length + " lessons practised" : "Progress unavailable"}</small>
              </div>
              <ChevronDown size={17} aria-hidden />
            </summary>
            <ul className="today-list grid items-start grid-cols-2 gap-4 pb-6">
              {group.map(lesson => <LessonPicker key={lesson.id} lesson={lesson}
                userId={userId} recommended={lesson === recommended}
                grammar={grammarTopics.flatMap(({ level: topicLevel, practice, id, title }) =>
                  topicLevel === level && practice?.scenarios.some(scenario =>
                    lesson.scenarios.some(item => item.id === scenario))
                    ? [{ id, label: title, scenarios: practice.scenarios }] : [])} />)}
            </ul>
          </details>) };
      })} />
      {words}
    </PageContainer>;
  }
  const draft = sequences.find(item => item.key === query.practise);
  const summary = todaySummary(activity ?? {
    sessions: [], today: new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date()),
  }, units);
  const { featured, next: scenario } = summary;
  const finished = activity?.sessions.find(item => item.day === activity.today);
  const userId = await resolveLearnerId();
  const pattern = !draft && activity ? recurringTopic(await learningHistory(userId).catch(() => []), units) : undefined;
  const week = activity && calendarWeek(activity.today, activity.sessions);
  return (
    <PageContainer className="today-page today-home">
      <header className="flex items-baseline flex-wrap gap-x-3 gap-y-1 text-muted text-sm">
        <h1 lang="de">{finished ? "Gut gemacht!" : "Hallo!"}</h1>
        {finished ? <p>You finished {finished.title} today.{" "}
          {(finished.hasReport || finished.transcriptDeleted) && (
            <Link href={`/session/${finished.id}/report`}>{finished.transcriptDeleted ? "View activity" : "View report"}</Link>
          )}
        </p> : activity ? "Ready to practise?" : "Practice history is unavailable. Showing the default suggestion."}
      </header>
      {query.practise && !draft && <p role="status">This suggestion is no longer available. Choose another conversation below.</p>}
      {draft ? <div id="draft"><PracticeDraft sequence={draft} units={units} /></div> : featured && (scenario ?
        <ul className="mt-4 list-none">
          <ScenarioPicker key={scenario.id} userId={userId} title={scenario.title}
            featured={{ suggestion: summary.suggestion && { label: summary.suggestion.label, reason: summary.suggestion.reason } }}
            progress={{ ...scenarioProgress([{ id: scenario.id, title: scenario.title, unitId: featured.id }], []), tracking: false }}
            grammar={grammarTopics.flatMap(({ level, practice, id, title }) =>
              level === featured.level && practice?.scenarios.includes(scenario.id)
                ? [{ id, label: title, scenarios: practice.scenarios }] : [])}>
            <div className="today-eyebrow flex items-center gap-2 text-sm text-muted">
              <span>{featured.level}</span> Try next
            </div>
            <h2 id="suggestion">{scenario.title}</h2>
            <p className="today-task text-muted">{scenario.task ?? featured.canDo}</p>
            <LessonArt unit={featured.id} />
          </ScenarioPicker>
        </ul> :
        <section className="card-surface mt-4">
          <h2>Today’s practice complete</h2>
          <p>You finished every scenario in {featured.title}. <Link href="/lessons">Choose another lesson</Link></p>
        </section>
      )}
      {words}
      {pattern && <Link className="inline-block text-sm mt-4 text-muted" href={`/grammar?level=${pattern.level}&topic=${pattern.id}`}>
        Want to practise {pattern.id === "A1-08" ? "the dative" : pattern.title} today?
      </Link>}
      {!draft && next && <Link className="follow-up-continue inline-block mt-4 no-underline" href={draftHref(next)}>
        Continue practising · {next.title} <span> · {next.choices[0]?.title} →</span>
      </Link>}
      {!draft && <OpenPractice saved={activity?.saved ?? []} />}
      {activity && week && <section className="week-strip" aria-label="This week">
        <strong>This week</strong>
        <div className="flex gap-2">
          {week.map(({ day, count }) => <span key={day} role="img" aria-label={day + ": " + count}
            title={day + ": " + count} className={count ? "bg-sage" : "bg-line"} />)}
        </div>
        <Link href="/settings#weekly">{week.reduce((sum, item) => sum + item.count, 0)} of {activity.weeklyGoal} {activity.weeklyGoal === 1 ? "conversation" : "conversations"} this week</Link>
      </section>}
      <Link className="inline-block mt-6 text-muted text-sm" href="/preview/practice">Preview the café demo</Link>
    </PageContainer>
  );
}
