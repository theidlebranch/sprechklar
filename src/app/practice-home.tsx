import { hosted } from "../server/beta";
import { usingDatabase } from "../server/db/client";
import { readModelSettings } from "../server/settings/model-settings";
import { OpenPractice } from "./open-practice";
import { followUp } from "../lib/follow-up";
import { draftHref } from "./follow-up";
import { PracticeDraft } from "./practice-draft";
import { CircleCheck, ChevronDown, Sunrise } from "lucide-react";
import { PageContainer } from "../components/layout/page-container";
import { loadCurriculum } from "../server/curriculum";
import { lessonProgress, scenarioProgress } from "./lesson-progress";
import { resolveLearnerId } from "../server/access";
import { FeaturedActions, LessonPicker, LevelBrowser } from "./lesson-picker";
import { LessonArt } from "./art/lesson-art";
import Link from "next/link";
import { getActivity } from "../server/activity";
import { todaySummary } from "./today";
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
  const words = view !== "today" && <datalist id="lesson-words">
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
  const { featured, finished, next: scenario } = summary;
  return (
    <PageContainer className="today-page">
      <div className="flex items-center flex-wrap justify-between gap-y-3 gap-x-4">
        <h1>{finished ? <span lang="de">Gut gemacht!</span> : <><span lang="de">Hallo!</span> Ready to practise?</>}</h1>
      </div>
      {!activity && <small>Practice history is unavailable. Showing the default suggestion.</small>}
      {finished && (
        <p className="today-completed flex items-center flex-wrap mt-3 text-sage gap-y-[.3rem] gap-x-[.6rem]">
          <CircleCheck size={18} aria-hidden />
          You finished {finished.title} today.
          {(finished.hasReport || finished.transcriptDeleted) && (
            <Link href={`/session/${finished.id}/report`}>{finished.transcriptDeleted ? "View activity" : "View report"}</Link>
          )}
        </p>
      )}
      {query.practise && !draft && <p role="status">This suggestion is no longer available. Choose another conversation below.</p>}
      {draft ? <div id="draft"><PracticeDraft sequence={draft} units={units} /></div> : featured && (
        <section className="today-feature grid grid-cols-[minmax(0,_1fr)_32%] items-center gap-4 p-[clamp(1rem,_2vw,_1.4rem)_clamp(1rem,_3vw,_2rem)] mt-[1.1rem] rounded-2xl bg-surface border border-solid border-line" aria-labelledby="suggestion">
          <div>
            <p className="today-eyebrow flex items-center gap-2 text-secondary font-[550] text-accent">
              <Sunrise size={18} aria-hidden />
              {!scenario ? "Today’s practice complete" : finished ? "Try next" : "Today’s conversation"}
              <span>{featured.level}</span>
            </p>
            <h2 id="suggestion">{scenario?.title ?? featured.title}</h2>
            <p className="today-task max-w-[62ch] text-balance text-[.97rem] [color:color-mix(in_srgb,_var(--ink)_80%,_var(--muted))]">{scenario ? scenario.task ?? featured.canDo
              : "You finished every scenario in this lesson. Pick a different situation below or come back tomorrow."}</p>
            {scenario ? (
              <FeaturedActions key={scenario.id} unitId={featured.id} scenarioId={scenario.id}
                suggestion={summary.suggestion && { label: summary.suggestion.label, reason: summary.suggestion.reason }} />
            ) : (
              <div className="today-actions flex items-center flex-wrap gap-y-[.9rem] gap-x-[1.25rem] mt-[.9rem]">
                <Link href="/lessons">Choose another lesson</Link>
                <Link href="/preview/practice">Preview a conversation</Link>
              </div>
            )}
          </div>
          <LessonArt unit={featured.id} />
        </section>
      )}
      {!draft && next && <Link className="follow-up-continue inline-block mt-4 no-underline" href={draftHref(next)}>
        Continue practising · {next.title} <span> · {next.choices[0]?.title} →</span>
      </Link>}
      {!draft && <OpenPractice saved={activity?.saved ?? []} />}
    </PageContainer>
  );
}
