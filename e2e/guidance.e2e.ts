import { expect, test } from "@playwright/test";
import { Client } from "pg";
import { z } from "zod";

test("a saved repetition suggests a task with a removable focus", async ({ page }) => {
  const response = await page.request.post("/api/sessions", {
    data: { unitId: "a1-u09-food", scenarioId: "order-coffee" },
  });
  const { id } = z.object({ id: z.uuid() }).parse(await response.json());
  const db = new Client({ connectionString: process.env.E2E_DATABASE_URL });
  await db.connect();
  try {
    await db.query(`insert into turns(session_id, idx, speaker, text) values
      ($1, 0, 'partner', 'Ich möchte Tee.'),
      ($1, 1, 'learner', 'Ich möchte Kaffee.')`, [id]);
    await db.query(`update sessions set started_at = now() - interval '37 hours',
      ended_at = now() - interval '36 hours' where id = $1`, [id]);
    await page.goto("/");
    await page.getByRole("button", { name: "Words", exact: true }).click();
    await expect(page.getByText(/You used it right after your partner/)).toBeVisible();
    await page.setViewportSize({ width: 360, height: 740 });
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.getByRole("radio", { name: "Practise freely" })).toBeChecked();
    for (const name of ["Ich esse gern", "Practise freely", "Ich möchte"]) {
      const choice = page.getByRole("radio", { name: new RegExp(name) });
      await choice.check();
      await expect(choice).toBeChecked();
    }
    await expect(page.getByText(/Ich möchte einen Kaffee/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await page.getByRole("button", { name: "Start conversation" }).click();
    await expect(page.getByText(/Words to practise · 0 of 1/)).toBeVisible();
    await page.goto("/progress");
    await page.getByText("All 47 phrases").click();
    await page.locator("summary").filter({ hasText: "1 conversation" }).click();
    await expect(page.getByText(/0 without a cue.*after your partner/)).toBeVisible();
  } finally {
    await db.query("delete from sessions where id = $1", [id]);
    await db.end();
  }
});
