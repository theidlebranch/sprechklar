"use client";

import { useState, type ReactNode } from "react";
import styles from "./practice-room.module.css";

export function GoalPreview({ children, count }: { children: ReactNode; count: number }) {
  const [expanded, setExpanded] = useState(false);
  return <div className={styles.preview} data-expanded={expanded}>
    {children}
    <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? "Show less" : `Show all ${count} goals`}
    </button>
  </div>;
}
