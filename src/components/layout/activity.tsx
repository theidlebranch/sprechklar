"use client";

import { useEffect } from "react";

const intervalMs = 60_000;
const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

export function ActivityTracker() {
  useEffect(() => {
    let last = 0;
    let pending: ReturnType<typeof setTimeout> | undefined;
    function send() {
      if (pending) clearTimeout(pending);
      pending = undefined;
      last = Date.now();
      void fetch("/api/activity", { method: "POST", keepalive: true }).catch(() => undefined);
    }
    function interact(event: Event) {
      if (!event.isTrusted || document.hidden) return;
      const delay = last + intervalMs - Date.now();
      if (delay <= 0) send();
      else pending ??= setTimeout(send, delay);
    }
    function flush() {
      if (document.hidden && pending) send();
    }
    for (const event of events) window.addEventListener(event, interact, { passive: true });
    document.addEventListener("visibilitychange", flush);
    return () => {
      clearTimeout(pending);
      for (const event of events) window.removeEventListener(event, interact);
      document.removeEventListener("visibilitychange", flush);
    };
  }, []);
  return null;
}
