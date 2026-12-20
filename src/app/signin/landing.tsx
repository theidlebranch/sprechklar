"use client";

import { Pause, Play } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { greetingsFor } from "./greetings";
import styles from "./landing.module.css";

function Learner() {
  const [text, setText] = useState("Servus!");
  const index = useRef(0);
  const previousHour = useRef(-1);

  function nextGreeting() {
    const hour = new Date().getHours();
    const options = greetingsFor(hour);
    // Each group starts with a time-specific greeting followed by two regional ones.
    index.current = hour === previousHour.current
      ? (index.current + 1) % options.length
      : Math.floor(Math.random() * options.length / 3) * 3;
    previousHour.current = hour;
    setText(options[index.current] ?? "Servus!");
  }

  return (
    <div className={styles.learner} onAnimationStart={nextGreeting} onAnimationIteration={nextGreeting}>
      <span lang="de">
        {text}
        <svg aria-hidden="true" viewBox="0 0 32 24">
          <path d="M14 0Q15 13 3 19Q24 21 28 0" fill="#fff5da" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
        </svg>
      </span>
    </div>
  );
}

function Wordmark() {
  return (
    <div className={styles.brand} role="img" aria-label="Sprechklar">
      <svg viewBox="0 0 76 13" aria-hidden="true" shapeRendering="crispEdges" fill="#fff5da">
        <path d="M1 0h6v1h1v2H6V2H2v2h5v1h1v4H7v1H1V9H0V7h2v1h4V6H1V5H0V1h1Z"/>
        <path fillRule="evenodd" d="M9 3h6v1h1v5h-1v1h-4v3H9Zm2 2v3h3V5Z"/>
        <path id="stem" d="M17 3h2v1h1V3h3v2h-3v1h-1v4h-2Z"/>
        <path fillRule="evenodd" d="M25 3h5v1h1v3h-5v1h5v2h-6V9h-1V4h1Zm1 1.5v1h3v-1Z"/>
        <path d="M33 3h5v2h-4v3h4v2h-5V9h-1V4h1ZM39 0h2v3h4v1h1v6h-2V5h-3v5h-2Z"/>
        <g fill="#ffce69">
          <path d="M47 0h2v6h1V5h1V4h1V3h3v1h-1v1h-1v1h-1v1h1v1h1v1h1v1h-3V9h-1V8h-2v2h-2ZM56 0h2v8h2v2h-3V9h-1Z"/>
          <path fillRule="evenodd" d="M62 3h5v1h1v6h-6V9h-1V6h1V5h4v-.5h-4Zm1 3.5V8h3V6.5Z"/>
          <use href="#stem" x="52"/>
        </g>
      </svg>
    </div>
  );
}

export function Landing({ children }: { children: ReactNode }) {
  const [paused, setPaused] = useState<boolean>();

  return (
    <main className={styles.scene} data-paused={paused}>
      <div className={styles.sky} aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => <i key={index} />)}
      </div>
      <div className={styles.bank} aria-hidden="true">
        <Learner />
      </div>
      <Wordmark />
      <div className={styles.intro}>
        <h1>Speak German <em>before you feel ready.</em></h1>
        <p>Order a coffee or meet a neighbour. Speak or type your reply and get feedback at your level.</p>
        {children}
      </div>
      <button className={styles.motion} aria-label="Pause animation" aria-pressed={paused ?? false}
        onClick={() => setPaused(!paused)}>
        {paused ? <Play /> : <Pause />}
      </button>
    </main>
  );
}
