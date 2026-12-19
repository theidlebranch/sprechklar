"use client";

import { useId, useRef, type ReactNode, type ComponentProps } from "react";

type Content = { children: ReactNode };
type Heading = { title: string; description?: string; action?: ReactNode };

export function PageHeader({ title, description, action }: Heading) {
  return <header className="ui-header flex-wrap justify-between">
    <div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}
  </header>;
}

export function Card({ children, className = "", ...props }: ComponentProps<"div">) {
  return <div {...props} className={`card-surface grid content-start gap-3 ${className}`}>{children}</div>;
}

export function Chip({ children, ...props }: ComponentProps<"button">) {
  return props.onClick || props.popoverTarget
    ? <button type="button" className="ui-chip inline-flex items-center gap-1 rounded-full px-3 py-1 text-secondary min-h-8 max-w-full text-muted bg-wash" {...props}>{children}</button>
    : <span className="ui-chip inline-flex items-center gap-1 rounded-full px-3 py-1 text-secondary min-h-8 max-w-full text-muted bg-wash">{children}</span>;
}

export const states = {
  new: "New", tried: "Tried", confident: "Confident", shaky: "Shaky", beaten: "Beaten",
};
type State = keyof typeof states;

export function StatusBadge({ state }: { state: State }) {
  return <span className="ui-badge inline-flex items-center gap-1 rounded-full px-3 py-1 min-h-8 max-w-full text-label font-semibold [background:color-mix(in_srgb,_currentColor_11%,_var(--surface))]" data-state={state}>{states[state]}</span>;
}

export function StatCard({ label, value, children }: { label: string; value: ReactNode; children?: ReactNode }) {
  return <Card><small>{label}</small><strong className="text-[2rem] leading-[1.15] tabular-nums">{value}</strong>{children}</Card>;
}

export function ProgressDots({ progress }: { progress: State[] }) {
  return <div className="ui-row flex-wrap" role="img" aria-label={progress.map(state => states[state]).join(", ")}>
    {progress.map((state, index) => <span className="ui-dot w-3 h-3 rounded-full bg-current" key={index} data-state={state} title={states[state]} />)}
  </div>;
}

export function SegmentedControl<T extends string>({ label, options, value, onChange }: {
  label: string; options: readonly T[]; value: T; onChange: (choice: T) => void;
}) {
  const name = useId();
  return <div role="radiogroup" aria-label={label} className="ui-segments flex-wrap w-fit p-1 bg-wash rounded-control">
    {options.map(option => <label key={option}>
      <input type="radio" name={name} checked={value === option} onChange={() => onChange(option)} />
      {option}
    </label>)}
  </div>;
}

export function EmptyState({ title, description, action }: Heading) {
  return <div className="ui-empty p-6 text-center"><h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function Drawer({ title, trigger, children }: Content & { title: string; trigger: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  return <>
    <button type="button" aria-haspopup="dialog" onClick={() => ref.current?.showModal()}>{trigger}</button>
    <dialog ref={ref} aria-labelledby={id} className="ui-drawer card-surface w-[min(25rem,_100vw_-_var(--space-6))] m-0 overflow-auto overscroll-contain ml-auto h-dvh max-h-none rounded-none">
      <div className="ui-header flex-wrap justify-between"><h2 id={id}>{title}</h2>
        <button type="button" onClick={() => ref.current?.close()}>Close</button>
      </div>
      {children}
    </dialog>
  </>;
}
