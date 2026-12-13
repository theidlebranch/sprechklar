import { lessonEssentials } from "../../lib/essentials";
import { BookOpen, Lightbulb, Target } from "lucide-react";
import type { ReactNode } from "react";
import type { SessionSpec } from "../../lib/schemas/session";
import { PageContainer } from "../layout/page-container";
import styles from "./practice-room.module.css";

type Brief = Pick<NonNullable<SessionSpec["lesson"]>,
  "level" | "title" | "scenarioTitle" | "task" | "goal" | "partnerRole" | "learnerRole" | "grammarNote">;

export function PracticeRoom({ unit, lesson, children, preview }: {
  unit: string;
  lesson: Brief;
  children: ReactNode;
  preview?: boolean;
}) {
  const starters = lessonEssentials(unit);
  return (
    <PageContainer className={styles.room}>
      <div className={styles.heading}>
        <p><span>{lesson.level}</span> {lesson.title}</p>
        <h1>{lesson.scenarioTitle}</h1>
      </div>
      <aside className={styles.guidance} aria-label="Practice guide">
        <h2><Target size={18} aria-hidden /> Your task</h2>
        <p>{lesson.task ?? lesson.goal}</p>
        <p className={styles.roles}>You are {lesson.learnerRole}. Your partner is {lesson.partnerRole}.</p>
        {lesson.grammarNote && (
          <details>
            <summary><Lightbulb size={16} aria-hidden />Grammar hint</summary>
            <p>{lesson.grammarNote}</p>
          </details>
        )}
        {!!starters.length && (
          <details>
            <summary><BookOpen size={16} aria-hidden />Essential expressions</summary>
            {starters.map(item => (
              <p key={item.label}><strong lang="de">{item.label}</strong> · {item.meaning}</p>
            ))}
          </details>
        )}
        {preview && <small>Preview · Scripted replies. Nothing is saved.</small>}
      </aside>
      {children}
    </PageContainer>
  );
}
