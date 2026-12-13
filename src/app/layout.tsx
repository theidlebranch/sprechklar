import { AppHeader } from "../components/layout/app-header";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Today · Sprechklar",
  description: "German speaking practice, one conversation at a time.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body><AppHeader />{children}</body>
    </html>
  );
}
