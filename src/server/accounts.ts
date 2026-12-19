import { createHash } from "node:crypto";
import { desc, eq, sql } from "drizzle-orm";
import type { Database } from "./db/client";
import { accounts } from "./db/schema";

export function isOwner(email: unknown, verified: unknown, owner = process.env.ADMIN_EMAIL_HASH) {
  return typeof email === "string" && verified === true &&
    createHash("sha256").update(email.trim().toLowerCase()).digest("hex") === owner;
}

export async function registerAccount(db: Database, subject: string, email: string) {
  await db.insert(accounts).values({ id: "google:" + subject, email })
    .onConflictDoUpdate({ target: accounts.id, set: { email, lastActiveAt: sql`now()` } });
}

export async function recordInteraction(db: Database, learner: string) {
  await db.update(accounts).set({ lastActiveAt: sql`greatest(${accounts.lastActiveAt}, now())` })
    .where(eq(accounts.id, learner));
}

export function listAccounts(db: Database) {
  return db.select({ email: accounts.email, joined: accounts.joinedAt, active: accounts.lastActiveAt })
    .from(accounts).orderBy(desc(accounts.lastActiveAt), accounts.email);
}
