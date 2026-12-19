"use client";

import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";

const subscribe = () => () => {};

export function Popover({ label, trigger, children, onDismiss }: {
  label: string;
  onDismiss?: () => void;
  trigger: (target: string) => ReactNode;
  children: (close: () => void) => ReactNode;
}) {
  const id = useId();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const cleanup = useRef<() => void>(() => {});

  useEffect(() => () => cleanup.current(), []);

  return <>
    {trigger(id)}
    {mounted && createPortal(
      <div id={id} role="dialog" aria-label={label} popover="auto" className="ui-popover card-surface w-[min(25rem,_100vw_-_var(--space-6))] m-0 overflow-auto overscroll-contain fixed inset-auto [box-shadow:0_1rem_3rem_rgb(0_0_0_/_.2)]"
        onBeforeToggle={event => {
          cleanup.current();
          if (event.newState !== "open") {
            onDismiss?.();
            return;
          }
          const node = event.currentTarget;
          const source = (event.nativeEvent as ToggleEvent & { source?: Element }).source ?? document.activeElement;
          const card = source?.closest("[data-popover-boundary]");
          const anchor = card ?? source?.closest("[data-popover-anchor]") ?? source;
          if (!anchor) return;
          const place = () => {
            const rect = anchor.getBoundingClientRect();
            if (card) {
              node.style.width = rect.width + "px";
              node.style.height = rect.height + "px";
              node.style.maxHeight = rect.height + "px";
              node.style.left = rect.left + "px";
              node.style.top = rect.top + "px";
              return;
            }
            const gap = parseFloat(getComputedStyle(node).paddingTop) / 2;
            const below = window.innerHeight - rect.bottom;
            const above = rect.top;
            const flip = below < node.scrollHeight + 2 * gap && above > below;
            node.style.maxHeight = Math.max(0, (flip ? above : below) - 2 * gap) + "px";
            node.style.left = Math.max(gap, Math.min(rect.left, innerWidth - node.offsetWidth - gap)) + "px";
            node.style.top = (flip ? above - node.offsetHeight - gap : rect.bottom + gap) + "px";
          };
          const observer = new ResizeObserver(place);
          observer.observe(node);
          observer.observe(anchor);
          window.addEventListener("resize", place);
          window.addEventListener("scroll", place, true);
          cleanup.current = () => {
            observer.disconnect();
            window.removeEventListener("resize", place);
            window.removeEventListener("scroll", place, true);
          };
        }}>
        {children(() => document.getElementById(id)?.hidePopover())}
      </div>, document.body)}
  </>;
}
