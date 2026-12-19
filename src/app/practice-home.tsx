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
import type { CurriculumUnit } from "../lib/schemas/unit";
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
  if (view === "grammar") {
    const situations = practiceChoices(units);
    const topic = grammarTopic(typeof query.topic === "string" ? query.topic : undefined);
    const level = topic?.level ?? (query.level === "A2" || query.level === "B1" ? query.level : "A1");
    return (
      <PageContainer className="today-page">
        <GrammarCatalogue key={topic?.id ?? level} level={level} selected={topic?.id}
          topics={grammarTopics.filter(item => item.level === level).map(item => ({
            ...item, suggested: item.id === next?.grammarId,
            count: activity?.sessions.filter(session => session.grammarId === item.id).length,
            choices: situations.filter(choice => choice.level === level && item.practice?.scenarios.includes(choice.scenarioId))
              .map(({ scenarioId: id, title, unitId }) => ({ id, title, unitId })),
          }))} />
      </PageContainer>
    );
  }
  if (view === "lessons") {
    const byLevel = Map.groupBy(units.map(unit => ({
      ...unit,
      counts: activity && Object.fromEntries(unit.scenarios.map(scenario => [
        scenario.id, activity.sessions.filter(s => s.unit === unit.id && s.scenario === scenario.id).length,
      ])),
    })), unit => unit.level);
    return (
      <PageContainer className="today-page">
        <LevelBrowser levels={Array.from(byLevel, ([level, lessons]) => ({
          level,
          content: <LessonGroup lessons={lessons} />,
        }))} />
      </PageContainer>
    );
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

type Lesson = CurriculumUnit & { counts: Record<string, number> | null };

function LessonGroup({ lessons }: { lessons: Lesson[] }) {
  return Array.from(Map.groupBy(lessons, lesson => lesson.section), ([title, group], index) =>
    title ? (
      <details className="chapter-group today-group [border-top:var(--card-border)]" key={title} open={index === 0}>
        <summary>
          <span>{group[0]?.chapter}–{group.at(-1)?.chapter}</span>
          {title}
          <ChevronDown size={17} aria-hidden />
        </summary>
        <LessonList lessons={group} />
      </details>
    ) : <LessonList key={index} lessons={group} />
  );
}

function LessonList({ lessons }: { lessons: Lesson[] }) {
  return (
    <ul className="today-list grid grid-cols-[repeat(2,_minmax(0,_1fr))] gap-4 pb-6">
      {lessons.map(({ id, chapter, title, canDo, scenarios, counts }) => (
        <LessonPicker key={id} counts={counts} lesson={{ id, chapter, title, canDo, scenarios }} />
      ))}
    </ul>
  );
}
