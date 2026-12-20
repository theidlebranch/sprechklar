"use client";

import Link from "next/link";
import { ArrowRight, Pause, Play, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./landing.module.css";

function Wordmark() {
  return (
    <h1 aria-label="Sprechklar">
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
    </h1>
  );
}

export function Landing({ local, failed, children }: {
  local: boolean;
  failed: boolean;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [paused, setPaused] = useState<boolean>();
  useEffect(() => {
    if (failed) dialog.current?.showModal();
  }, [failed]);

  return (
    <main className={styles.scene} data-paused={paused}>
      <div className={styles.sky} aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => <i key={index} />)}
      </div>
      <div className={styles.bank} aria-hidden="true">
        <div className={styles.learner} />
      </div>
      <div className={styles.intro}>
        <Wordmark />
        <p>Practise speaking German, one conversation at a time.</p>
        {local ? <Link href="/" prefetch={false}>Start practising <ArrowRight /></Link> :
          <button onClick={() => dialog.current?.showModal()}>Get started <ArrowRight /></button>}
      </div>
      <button className={styles.motion} aria-label="Pause animation" aria-pressed={paused ?? false}
        onClick={() => setPaused(!paused)}>
        {paused ? <Play /> : <Pause />}
      </button>
      {!local && <dialog className="signin-page" ref={dialog} aria-labelledby="login-title">
        <button className={styles.close} aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
        {children}
      </dialog>}
    </main>
  );
}
