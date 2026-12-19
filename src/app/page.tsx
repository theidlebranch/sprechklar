import { hosted } from "../server/beta";
import { usingDatabase } from "../server/db/client";
import { readModelSettings } from "../server/settings/model-settings";
import { OpenPractice } from "./open-practice";
import { followUp } from "../lib/follow-up";
import { draftHref } from "./follow-up";
import { PracticeDraft } from "./practice-draft";
import personal from "./follow-up.module.css";
import { ArrowUpRight, CircleCheck, ChevronDown, Sunrise } from "lucide-react";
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
import grammarStyles from "./grammar-catalogue.module.css";
import styles from "./today.module.css";

export const dynamic = "force-dynamic";

export default async function Today({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [units, activity, query] = await Promise.all([loadCurriculum(), getActivity(), searchParams]);
  const configured = hosted() ? await usingDatabase(readModelSettings).then(s => s.keyConfigured).catch(() => null) : true;
  if (configured === null) return <PageContainer>
    <h1>Today</h1>
    <p role="alert">We couldn’t load your saved settings. Try again shortly.</p>
    <Link href="/">Reload Today</Link>
  </PageContainer>;
  if (!configured) {
    return <PageContainer className={styles.today}>
      <h1>Welcome to Sprechklar</h1>
      <section className={styles.setup}>
        <h2>Start your first conversation</h2>
        <p>Connect your OpenRouter account, then pick a topic and practise in German. You can type or use your microphone.</p>
        <p>We save your submitted messages and reports. Your browser may process dictation online. Sprechklar doesn’t store audio.</p>
        <Link href="/settings">Set up my API key →</Link>
      </section>
    </PageContainer>;
  }
  const situations = practiceChoices(units);
  const grammar = query.tab === "grammar";
  const topic = grammarTopic(typeof query.topic === "string" ? query.topic : undefined);
  const level = topic?.level ?? (query.level === "A2" || query.level === "B1" ? query.level : "A1");
  const { next, sequences } = followUp(activity?.sessions ?? [], units, activity?.dismissed);
  const draft = sequences.find(item => item.key === query.practise);
  const summary = todaySummary(activity ?? {
    sessions: [], today: new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date()),
  }, units);
  const { featured, finished, next: scenario } = summary;
  const byLevel = Map.groupBy(units.map(unit => ({
    ...unit,
    counts: activity && Object.fromEntries(unit.scenarios.map(scenario => [
      scenario.id, activity.sessions.filter(s => s.unit === unit.id && s.scenario === scenario.id).length,
    ])),
  })), unit => unit.level);

  return (
    <PageContainer className={styles.today}>
      <div className={styles.welcome}>
        <h1>{finished ? <span lang="de">Gut gemacht!</span> : <><span lang="de">Hallo!</span> Ready to practise?</>}</h1>
        {summary.conversations > 0 && (
          <Link className={styles.week} href="/progress">
            <span>Last 7 days</span>
            <strong>{summary.conversations} {summary.conversations === 1 ? "conversation" : "conversations"}</strong>
            <span>·</span>
            <strong>{summary.minutes < 1 ? "<1" : Math.round(summary.minutes)} min</strong>
            <ArrowUpRight size={16} aria-hidden />
          </Link>
        )}
      </div>
      {!activity && <small>Practice history is unavailable. Showing the default suggestion.</small>}
      {finished && (
        <p className={styles.completed}>
          <CircleCheck size={18} aria-hidden />
          You finished {finished.title} today.
          {(finished.hasReport || finished.transcriptDeleted) && (
            <Link href={`/session/${finished.id}/report`}>{finished.transcriptDeleted ? "View activity" : "View report"}</Link>
          )}
        </p>
      )}
      {query.practise && !draft && <p role="status">This suggestion is no longer available. Choose another conversation below.</p>}
      {draft ? <div id="draft"><PracticeDraft sequence={draft} units={units} /></div> : featured && (
        <section className={styles.feature} aria-labelledby="suggestion">
          <div>
            <p className={styles.eyebrow}>
              <Sunrise size={18} aria-hidden />
              {!scenario ? "Today’s practice complete" : finished ? "Try next" : "Today’s conversation"}
              <span>{featured.level}</span>
            </p>
            <h2 id="suggestion">{scenario?.title ?? featured.title}</h2>
            <p className={styles.task}>{scenario ? scenario.task ?? featured.canDo
              : "You finished every scenario in this lesson. Pick a different situation below or come back tomorrow."}</p>
            {scenario ? (
              <FeaturedActions key={scenario.id} unitId={featured.id} scenarioId={scenario.id}
                suggestion={summary.suggestion && { label: summary.suggestion.label, reason: summary.suggestion.reason }} />
            ) : (
              <div className={styles.actions}>
                <Link href="/#lessons">Choose another lesson</Link>
                <Link href="/preview/practice">Preview a conversation</Link>
              </div>
            )}
          </div>
          <LessonArt unit={featured.id} />
        </section>
      )}
      {!draft && next && <Link className={personal.continue} href={draftHref(next)}>
        Continue practising · {next.title} <span> · {next.choices[0]?.title} →</span>
      </Link>}
      {!draft && <OpenPractice saved={activity?.saved ?? []} />}
      <nav id="lessons" className={grammarStyles.tabs} aria-label="Explore practice">
        <Link href="/#lessons" aria-current={!grammar ? "page" : undefined}>Lessons</Link>
        <Link href="/?tab=grammar&level=A1#lessons" aria-current={grammar ? "page" : undefined}>Grammar</Link>
      </nav>
      {grammar ? (
        <GrammarCatalogue key={topic?.id ?? level} level={level} selected={topic?.id}
          topics={grammarTopics.filter(item => item.level === level).map(item => ({
            ...item, suggested: item.id === next?.grammarId,
            count: activity?.sessions.filter(session => session.grammarId === item.id).length,
            choices: situations.filter(choice => choice.level === level && item.practice?.scenarios.includes(choice.scenarioId))
              .map(({ scenarioId: id, title, unitId }) => ({ id, title, unitId })),
          }))} />
      ) : (
        <LevelBrowser levels={Array.from(byLevel, ([level, lessons]) => ({
          level,
          content: <LessonGroup lessons={lessons} />,
        }))} />
      )}
    </PageContainer>
  );
}

type Lesson = CurriculumUnit & { counts: Record<string, number> | null };

function LessonGroup({ lessons }: { lessons: Lesson[] }) {
  return Array.from(Map.groupBy(lessons, lesson => lesson.section), ([title, group], index) =>
    title ? (
      <details className={`chapter-group ${styles.group}`} key={title} open={index === 0}>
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
    <ul className={styles.list}>
      {lessons.map(({ id, chapter, title, canDo, scenarios, counts }) => (
        <LessonPicker key={id} counts={counts} lesson={{ id, chapter, title, canDo, scenarios }} />
      ))}
    </ul>
  );
}
