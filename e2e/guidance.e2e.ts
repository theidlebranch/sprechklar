import { expect, test } from "@playwright/test";
import { Client } from "pg";
import { z } from "zod";

test("a saved conversation appears in read-only My words", async ({ page }) => {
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
    await page.goto("/vocabulary?deck=My%20words");
    await page.getByRole("searchbox").fill("kaffee");
    await page.getByRole("button", { name: /Details for kaffee/i }).click();
    await expect(page.locator(".word-detail")).toContainText("1 conversation");
    await expect(page.getByText(/selected|Practise these words/)).toHaveCount(0);
  } finally {
    await db.query("delete from sessions where id = $1", [id]);
    await db.end();
  }
});
