"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function AppHeader() {
  const path = usePathname();
  return (
    <header>
      <div className="shell">
        <Link className="wordmark" href="/">Sprechklar</Link>
        <nav aria-label="Main">
          {Object.entries({ "/": "Today", "/history": "History", "/settings": "Settings" }).map(([href, label]) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
