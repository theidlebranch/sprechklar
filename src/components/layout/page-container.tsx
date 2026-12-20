import type { ReactNode } from "react";

export function PageContainer({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <main className={`shell ${className}`}>{children}</main>;
}

export function PageHeader({ title, id, lang, description, children }: {
  title: string;
  id?: string;
  lang?: string;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-muted">
        <h1 id={id} lang={lang}>{title}</h1>
        {description}
      </div>
      {children}
    </header>
  );
}
