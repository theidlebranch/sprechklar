import { createHash, randomUUID } from "node:crypto";
import { expect, test, vi } from "vitest";
import { eq } from "drizzle-orm";
import { isOwner, listAccounts, recordInteraction, registerAccount } from "./accounts";
import { usingDatabase } from "./db/client";
import { accounts } from "./db/schema";

vi.mock("varlock/env", () => ({ ENV: process.env }));

test("only the configured Google-verified account can read Users", () => {
  const email = "owner@example.org";
  const hash = createHash("sha256").update(email).digest("hex");
  expect(isOwner(email.toUpperCase(), true, hash)).toBe(true);
  expect(isOwner(email, false, hash)).toBe(false);
  expect(isOwner(email, undefined, hash)).toBe(false);
  expect(isOwner("other@example.org", true, hash)).toBe(false);
  expect(isOwner(email, true, "")).toBe(false);
});

test.skipIf(process.env.RUN_DATABASE_TESTS !== "1")("activity advances between sign-ins and first sign-in remains stable", async () => {
  const subject = randomUUID();
  const id = "google:" + subject;
  const email = subject + "@example.org";
  await usingDatabase(async db => {
    try {
      await registerAccount(db, subject, email);
      const initial = (await listAccounts(db)).find(user => user.email === email)!;
      await recordInteraction(db, id);
      const active = (await listAccounts(db)).find(user => user.email === email)!;
      expect(Date.parse(active.active)).toBeGreaterThan(Date.parse(initial.active));
      await registerAccount(db, subject, email);
      const users = (await listAccounts(db)).filter(user => user.email === email);
      expect(users).toHaveLength(1);
      expect(users[0]!.joined).toBe(initial.joined);
      expect(Object.keys(users[0]!).sort()).toEqual(["active", "email", "joined"]);
    } finally {
      await db.delete(accounts).where(eq(accounts.id, id));
    }
  });
});
