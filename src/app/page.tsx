import { loadCurriculum } from "../server/curriculum";
import type { CurriculumUnit } from "../lib/schemas/unit";

export default async function Today() {
  const units = await loadCurriculum();
  const byLevel = Map.groupBy(units, (unit) => unit.level);

  return (
    <>
      <header className="masthead">
        <div className="shell">
          <span className="wordmark">Sprechklar<span>.</span></span>
          <span className="current-page" aria-current="page">Today</span>
        </div>
      </header>
      <main className="shell">
        <h1>German lessons</h1>
        {Array.from(byLevel, ([level, lessons]) => (
          <LessonGroup key={level} level={level} lessons={lessons} />
        ))}
      </main>
    </>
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
          <li key={lesson.id}>
            <h3>{lesson.title}</h3>
            <p>{lesson.canDo}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
