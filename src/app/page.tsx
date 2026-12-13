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
      <ul className="lesson-list">
        {lessons.map((lesson) => (
          <LessonPicker key={lesson.id} lesson={{ id: lesson.id, title: lesson.title, canDo: lesson.canDo, scenarios: lesson.scenarios }} />
        ))}
      </ul>
    </section>
  );
}
