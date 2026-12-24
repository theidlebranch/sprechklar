import { expect, test } from "@playwright/test";
import { Client } from "pg";
import { z } from "zod";

test("two reports lead to one editable follow-up and a reversible dismissal", async ({ page }) => {
  const db = new Client({ connectionString: process.env.E2E_DATABASE_URL });
  await db.connect();
  const ids: string[] = [];
  try {
    for (const noun of ["Park", "Supermarkt"]) {
      const result = await page.request.post("/api/sessions", {
        data: { unitId: "a1-u15-city", scenarioId: "moving" },
      });
      const { id } = z.object({ id: z.uuid() }).parse(await result.json());
      ids.push(id);
      const said = `Gibt es hier ein ${noun}?`;
      const analysis = {
        strength: null, focus: null,
        mistakes: [{ turnIndex: 0, said, better: said.replace("ein ", "einen "), explanation: "Use the accusative." }],
        grammar: [{ id: "A1-07", outcome: "corrected", said, turnIndex: 0 }],
      };
      await db.query("insert into turns(session_id, idx, speaker, text) values ($1,0,'learner',$2)", [id, said]);
      await db.query("update sessions set ended_at=now() where id=$1", [id]);
      await db.query("insert into session_analytics(session_id,status,metrics,analysis) values ($1,'ready',$2,$3)",
        [id, { version: 1, learnerTurns: 1, sentences: 1, distinctWords: 5 }, analysis]);
      await page.goto(`/session/${id}/report`);
      await expect(page.getByRole("link", { name: "Practise this" })).toHaveCount(ids.length === 2 ? 1 : 0);
    }
    await page.getByRole("link", { name: "Practise this" }).click();
    await expect(page.getByLabel("Situation", { exact: true })).toContainText("A local recommendation");
    await page.getByRole("button", { name: "Practise freely" }).click();
    await expect(page.getByLabel("Grammar focus", { exact: true })).toContainText("No grammar focus");
    await page.getByRole("link", { name: /Back to today/ }).click();
    await expect(page.getByRole("heading", { name: "Your next conversation" })).toHaveCount(0);
    await page.goto("/progress");
    await page.getByRole("link", { name: /Practise this/ }).click();
    await expect(page.getByLabel("Grammar focus", { exact: true })).toContainText("Asking what’s nearby");
    await page.getByRole("button", { name: "Start conversation", exact: true }).click();
    await expect(page.getByText("Focus · Asking what’s nearby with es gibt")).toBeVisible();
    const started = page.url().split("/").at(-1)!;
    ids.push(started);
    const saved = await db.query("select spec->'followUp' as origin from sessions where id=$1", [started]);
    expect(saved.rows[0].origin.sources).toEqual([ids[1], ids[0]]);
    await page.goto("/progress");
    await expect(page.getByRole("button", { name: /^(Overview|History)$/ })).toHaveCount(0);
    const area = page.locator("#practice");
    await expect(area.getByText("Suggested correction")).toHaveCount(0);
    await area.getByRole("button", { name: "Dismiss suggestion" }).click();
    await expect(area.getByRole("button", { name: "Dismiss suggestion" })).toHaveCount(0);
    await area.locator("summary").first().click();
    await area.getByRole("button", { name: "Allow suggestions again" }).click();
    await expect(area.getByRole("link", { name: "Practise this" })).toBeVisible();
  } finally {
    await db.query("delete from sessions where id=any($1)", [ids]);
    await db.end();
  }
});
