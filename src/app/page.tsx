import { PageContainer } from "../components/layout/page-container";
import { loadCurriculum } from "../server/curriculum";
import type { CurriculumUnit } from "../lib/schemas/unit";
import { LessonPicker } from "./lesson-picker";

export default async function Today() {
  const units = await loadCurriculum();
  const byLevel = Map.groupBy(units, (unit) => unit.level);

  return (
    <PageContainer>
      <h1>Practice German</h1>
      {Array.from(byLevel, ([level, lessons]) => (
        <LessonGroup key={level} level={level} lessons={lessons} />
      ))}
    </PageContainer>
  );
}

function LessonGroup({
  level,
  lessons,
}: Readonly<{ level: CurriculumUnit["level"]; lessons: CurriculumUnit[] }>) {
  return (
    <section aria-labelledby={`level-${level}`}>
      <h2 id={`level-${level}`}>{level}</h2>
      {Array.from(Map.groupBy(lessons, lesson => lesson.section), ([title, group], index) =>
        title ? (
          <details className="chapter-group" key={title} open={index === 0}>
            <summary>{group[0]?.chapter}–{group.at(-1)?.chapter} · {title}</summary>
            <LessonList lessons={group} />
          </details>
        ) : <LessonList key={level} lessons={group} />
      )}
    </section>
  );
}

function LessonList({ lessons }: { lessons: CurriculumUnit[] }) {
  return (
    <ul className="lesson-list">
      {lessons.map(({ id, chapter, title, canDo, scenarios }) => (
        <LessonPicker key={id} lesson={{ id, chapter, title, canDo, scenarios }} />
      ))}
    </ul>
  );
}
