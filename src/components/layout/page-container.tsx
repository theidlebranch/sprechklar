import type { ReactNode } from "react";

export function PageContainer({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <main className={`shell ${className}`}>{children}</main>;
}

export function PageHeader({ title, icon, id, lang, description, children }: {
  title: string;
  icon?: ReactNode;
  id?: string;
  lang?: string;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="page-heading flex min-h-16 flex-wrap items-center justify-between gap-3 bg-surface py-2 [border-bottom:var(--card-border)]">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-muted">
        <h1 className="flex items-center gap-2 text-lg font-semibold leading-7 tracking-tight text-ink" id={id} lang={lang}>{icon}{title}</h1>
        {description}
      </div>
      {children}
    </header>
  );
}
