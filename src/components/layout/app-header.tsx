"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { ActivityTracker } from "./activity";
import { PanelLeftClose, PanelLeftOpen, BookMarked, GraduationCap, Info, Users, LogOut, Moon, Settings, Sun, BookOpen, ChartNoAxesColumn, House, History } from "lucide-react";
import { Button } from "../ui/controls";

const links = [
  ["/", "Today", House], ["/lessons", "Browse lessons", BookMarked],
  ["/grammar", "Browse grammar", GraduationCap], ["/vocabulary", "Vocabulary", BookOpen],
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
    <Button className="app-header-icon border-0 p-[.6rem]" type="button" aria-label={label} title={label} onClick={() => {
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

export function AppHeader({ beta, owner }: { beta: boolean; owner: boolean }) {
  const path = usePathname();
  const [preference, setPreference] = useState(false);
  const session = /^\/session\/[^/]+$/.test(path) || path === "/preview/practice";
  const [expandedPath, setExpandedPath] = useState<string | null>(null);
  const collapsed = session ? expandedPath !== path : preference;
  const toggle = useCallback(() => {
    if (session) setExpandedPath(current => current === path ? null : path);
    else setPreference(value => !value);
  }, [path, session]);
  const [previousPath, setPreviousPath] = useState(path);
  if (previousPath !== path) {
    setPreviousPath(path);
    setExpandedPath(null);
  }
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (!event.ctrlKey || event.altKey || event.metaKey || event.shiftKey ||
          event.key.toLowerCase() !== "b" || event.defaultPrevented ||
          !window.matchMedia("(min-width: 1024px)").matches) return;
      event.preventDefault();
      if (!event.repeat) toggle();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [toggle]);
  const Toggle = collapsed ? PanelLeftOpen : PanelLeftClose;
  const label = collapsed ? "Expand sidebar" : "Collapse sidebar";
  if (path === "/signin") return null;
  return (
    <header className="app-header h-[var(--header)] [border-bottom:var(--card-border)] bg-surface" data-collapsed={collapsed}>
      {beta && <ActivityTracker />}
      <div className="app-header-inner h-full px-[clamp(.5rem,_2vw,_2rem)] gap-[.35rem] whitespace-nowrap">
        <Link className="app-header-brand" href="/" aria-label="Sprechklar">
          <svg width="33" height="33" viewBox="0 0 36 36" aria-hidden>
            <path fill="currentColor" d="M18 2C8 2 1 8 1 17c0 5 2 9 6 12l-1 5 9-3c11 1 20-5 20-14C35 8 28 2 18 2Z" />
            <path d="M10 15v4m5-9v14m6-12v10m5-7v4" stroke="var(--on-accent)" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
          <span>Sprechklar</span>
        </Link>
        <button type="button" className="app-header-toggle hidden border-0 p-2" aria-label={label} aria-expanded={!collapsed}
          aria-keyshortcuts="Control+b" title={`${label} (Ctrl+B)`} onClick={() => toggle()}>
          <Toggle size={18} aria-hidden />
        </button>
        <nav aria-label="Main">
          {links.map(([href, label, Icon]) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined} aria-label={label} title={label}><Icon size={18} aria-hidden /><span>{label}</span></Link>
          ))}
        </nav>
        <div className="app-header-tools ml-auto">
          <Appearance />
          <Link href="/about" aria-label="About" title="About" aria-current={path === "/about" ? "page" : undefined}><Info size={18} aria-hidden /><span>About</span></Link>
          {owner && <Link href="/users" aria-label="Users" title="Users" aria-current={path === "/users" ? "page" : undefined}><Users size={18} /><span>Users</span></Link>}
          <Link href="/settings" aria-label="Settings" title="Settings" aria-current={path === "/settings" ? "page" : undefined}>
            <Settings size={18} /><span>Settings</span>
          </Link>
          {beta && <Link prefetch={false} href="/api/auth/signout" aria-label="Sign out" title="Sign out"><LogOut size={18} /><span>Sign out</span></Link>}
        </div>
      </div>
    </header>
  );
}
