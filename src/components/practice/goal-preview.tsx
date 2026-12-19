"use client";

import { useState, type ReactNode } from "react";

export function GoalPreview({ children, count }: { children: ReactNode; count: number }) {
  const [expanded, setExpanded] = useState(false);
  return <div className="practice-room-preview" data-expanded={expanded}>
    {children}
    <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? "Show less" : `Show all ${count} goals`}
    </button>
  </div>;
}
