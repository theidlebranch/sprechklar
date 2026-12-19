"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { LogOut, Moon, Settings, Sun, BookOpen, ChartNoAxesColumn, House, History } from "lucide-react";
import { Button } from "../ui/controls";
import styles from "./app-header.module.css";

const links = [
  ["/", "Today", House], ["/vocabulary", "Vocabulary", BookOpen],
  ["/progress", "Progress", ChartNoAxesColumn], ["/history", "History", History],
] as const;

function darkMode() {
  const { theme } = document.documentElement.dataset;
  return theme ? theme === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function subscribe(update: () => void) {
  const query = window.matchMedia("(prefers-color-scheme: dark)");
  query.addEventListener("change", update);
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => {
    observer.disconnect();
    query.removeEventListener("change", update);
  };
}

function Appearance() {
  const dark = useSyncExternalStore(subscribe, darkMode, () => false);
  const value = dark ? "light" : "dark";
  const label = `Switch to ${value} mode`;
  const Icon = dark ? Sun : Moon;
  return (
    <Button className={styles.icon} type="button" aria-label={label} title={label} onClick={() => {
      document.documentElement.dataset.theme = value;
      try {
        localStorage.setItem("sprechklar-theme", value);
      } catch {
        // The current page still switches if persistence is disabled.
      }
    }}>
      <Icon aria-hidden size={18} />
    </Button>
  );
}

export function AppHeader({ beta }: { beta: boolean }) {
  const path = usePathname();
  if (path === "/signin") return null;
  return (
    <header className={styles.header}>
      <div className={`shell ${styles.inner}`}>
        <Link className={styles.brand} href="/" aria-label="Sprechklar">
          <svg width="33" height="33" viewBox="0 0 36 36" aria-hidden>
            <path fill="currentColor" d="M18 2C8 2 1 8 1 17c0 5 2 9 6 12l-1 5 9-3c11 1 20-5 20-14C35 8 28 2 18 2Z" />
            <path d="M10 15v4m5-9v14m6-12v10m5-7v4" stroke="var(--on-accent)" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
          <span>Sprechklar</span>
        </Link>
        <nav aria-label="Main">
          {links.map(([href, label, Icon]) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined} aria-label={label}><Icon size={18} aria-hidden /><span>{label}</span></Link>
          ))}
        </nav>
        <div className={styles.tools}>
          <Appearance />
          {beta && <Link prefetch={false} className={styles.icon} href="/api/auth/signout" aria-label="Sign out" title="Sign out"><LogOut size={18} /></Link>}
          <Link className={styles.icon} href="/settings" aria-label="Settings" title="Settings"
            aria-current={path === "/settings" ? "page" : undefined}><Settings size={18} aria-hidden /></Link>
        </div>
      </div>
    </header>
  );
}
