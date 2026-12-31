"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { ActivityTracker } from "./activity";
import { Activity, Brain, Ellipsis, UserRound, PanelLeftClose, PanelLeftOpen, BookMarked, Info, Users, LogOut, Moon, Settings, Sun, BookOpen, ChartNoAxesColumn, House, History } from "lucide-react";


const links = [
  ["/", "Today", House], ["/practice", "Practice", BookMarked], ["/vocabulary", "Words", BookOpen],
  ["/progress", "Progress", ChartNoAxesColumn], ["/history", "History", History],
  ["/memory", "Memory", Brain], ["/usage", "Usage", Activity],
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
  const Icon = dark ? Moon : Sun;
  return (
    <button className="account-theme" type="button" aria-label={label} title={label} onClick={() => {
      document.documentElement.dataset.theme = value;
      try {
        localStorage.setItem("sprechklar-theme", value);
      } catch {
        // The current page still switches if persistence is disabled.
      }
    }}>
      Theme <Icon aria-hidden size={16} />
    </button>
  );
}

type HeaderProps = {
  version: string;
  beta: boolean;
  owner: boolean;
  name?: string | null;
  email?: string | null;
};

export function AppHeader({ version, beta, owner, name, email }: HeaderProps) {
  const displayName = name?.trim() || email?.split("@")[0] || (beta ? "Account" : "Local profile");
  const path = usePathname();
  const [preference, setPreference] = useState(false);
  const session = /^\/session\/[^/]+$/.test(path) || path === "/preview/practice";
  const [collapsedPath, setCollapsedPath] = useState<string | null>(null);
  const collapsed = session ? collapsedPath === path : preference;
  const toggle = useCallback(() => {
    if (session) setCollapsedPath(current => current === path ? null : path);
    else setPreference(value => !value);
  }, [path, session]);
  const [previousPath, setPreviousPath] = useState(path);
  if (previousPath !== path) {
    setPreviousPath(path);
    setCollapsedPath(null);
  }
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (!event.metaKey || event.altKey || event.ctrlKey || event.shiftKey ||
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
    <header className="app-header h-[var(--header)] [border-bottom:var(--card-border)] bg-surface lg:bg-paper" data-collapsed={collapsed}>
      {beta && <ActivityTracker />}
      <div className="app-header-inner h-full px-[clamp(.5rem,_2vw,_2rem)] gap-[.35rem] whitespace-nowrap">
        <Link className="app-header-brand" href="/" aria-label="Sprechklar">
          <svg width="26" height="26" viewBox="0 0 36 36" aria-hidden>
            <path fill="currentColor" d="M18 2C8 2 1 8 1 17c0 5 2 9 6 12l-1 5 9-3c11 1 20-5 20-14C35 8 28 2 18 2Z" />
            <path d="M10 15v4m5-9v14m6-12v10m5-7v4" stroke="var(--on-accent)" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
          <span>Sprechklar <small className="text-muted text-[11px] font-medium tracking-normal">v{version}</small></span>
        </Link>
        <button type="button" className="app-header-toggle hidden border-0 p-2" aria-label={label} aria-expanded={!collapsed}
          aria-keyshortcuts="Meta+b" title={`${label} (⌘B)`} onClick={() => toggle()}>
          <Toggle size={16} aria-hidden />
        </button>
        <nav aria-label="Main">
          {links.map(([href, label, Icon]) => (
            <Link key={href} href={href} aria-current={path === href || (session && href === "/practice") ? "page" : undefined} aria-label={label} title={label}><Icon size={16} aria-hidden /><span>{label}</span></Link>
          ))}
        </nav>
        <div className="app-header-tools ml-auto">
          {owner && <Link href="/users" aria-label="Users" title="Users" aria-current={path === "/users" ? "page" : undefined}>
            <Users size={16} aria-hidden /><span>Users</span>
          </Link>}
          <button type="button" className="account-trigger" popoverTarget="account-menu" aria-label="Account menu" title={displayName}>
            <span className="account-avatar" aria-hidden>{name || email ? Array.from(displayName)[0]?.toUpperCase() : <UserRound size={15} />}</span>
            <span className="account-name">{displayName}</span>
            <Ellipsis size={16} aria-hidden />
          </button>
        </div>
      </div>
      <div id="account-menu" className="account-menu" popover="auto" key={path} aria-label="Account" role="group">
        <div className="account-identity">
          <strong>{displayName}</strong>
          {email && <span>{email}</span>}
        </div>
        <Link href="/settings" aria-current={path === "/settings" ? "page" : undefined}
          onClick={closeMenu}>Settings <Settings size={16} aria-hidden /></Link>
        <Appearance />
        <Link href="/about" aria-current={path === "/about" ? "page" : undefined}
          onClick={closeMenu}>About <Info size={16} aria-hidden /></Link>
        {beta && <button type="button" className="account-theme" onClick={() => {
          void signOut({ redirectTo: "/signin" });
        }}>Sign out <LogOut size={16} aria-hidden /></button>}
      </div>
    </header>
  );
}

function closeMenu(event: React.MouseEvent<HTMLAnchorElement>) {
  event.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
}
