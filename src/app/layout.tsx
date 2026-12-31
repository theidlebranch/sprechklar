import manifest from "../../package.json";
import { Telemetry } from "./telemetry";
import { auth } from "../server/auth";
import { googleConfigured } from "../server/beta";
import { hosted } from "../server/beta";
import { AppHeader } from "../components/layout/app-header";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource-variable/source-serif-4";
import "@fontsource-variable/source-serif-4/wght-italic.css";
import "./globals.css";

// Set the explicit preference before first paint. System mode follows CSS color-scheme.
const themeScript = `try {
  const theme = localStorage.getItem("sprechklar-theme");
  if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
} catch {}`;

export const metadata: Metadata = {
  title: "Today · Sprechklar",
  description: "German speaking practice, one conversation at a time.",
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const session = hosted() && googleConfigured() ? await auth() : null;
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>
        <AppHeader version={manifest.version} beta={hosted()} owner={session?.owner === true}
          name={session?.user?.name} email={session?.user?.email} />
        {children}
        {process.env.VERCEL === "1" && <Telemetry />}
      </body>
    </html>
  );
}
