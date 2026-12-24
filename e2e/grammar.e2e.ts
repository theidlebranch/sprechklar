import { expect, test } from "@playwright/test";

test("grammar search filters the available conversations by level", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await page.getByRole("link", { name: "Practice", exact: true }).click();
  await page.getByRole("link", { name: "Grammar", exact: true }).click();
  const catalogue = page.getByRole("region", { name: "Practice" });
  await expect(catalogue.locator(".library-group button")).toHaveCount(21);
  const search = catalogue.getByRole("searchbox");
  await search.fill("Akkusativ");
  await expect(catalogue.getByRole("button", { name: "Nominative and accusative" })).toBeVisible();
  await search.fill("separable verbs");
  await expect(catalogue.getByText("Trennbare Verben")).toBeVisible();
  await search.fill("A1-12");
  await expect(catalogue.getByText("Talking about skills with können")).toBeVisible();
  await search.fill("No such topic");
  await expect(catalogue.getByRole("status")).toContainText("No matching A1 topics");
  await catalogue.getByRole("link", { name: "A2", exact: true }).click();
  await expect(catalogue.locator(".library-group button")).toHaveCount(24);
  await search.fill("A2-20");
  await expect(catalogue.getByText("Adjektivendungen")).toBeVisible();
  await catalogue.getByRole("link", { name: "B1", exact: true }).click();
  await expect(catalogue.locator(".library-group button")).toHaveCount(27);
  await expect(page.evaluate(() => document.documentElement.scrollWidth)).resolves.toBeLessThanOrEqual(360);
  await page.getByRole("link", { name: "Lessons", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Practice" })).toBeVisible();
});

test("bookmark a topic, start the chosen conversation", async ({ page }) => {
  await page.goto("/?tab=grammar&level=A1#lessons");
  await page.getByText("Nouns, pronouns and cases").click();
  await page.getByRole("button", { name: "Nominative and accusative" }).click();
  await expect(page).toHaveURL(/topic=A1-07$/);
  await page.reload();
  const catalogue = page.getByRole("region", { name: "Practice" });
  await expect(catalogue.getByRole("heading", { name: "Nominative and accusative" })).toBeVisible();
  await catalogue.locator(".library-scenario").filter({ hasText: "A local recommendation" }).getByText("Start").click();
  await expect(page.getByRole("heading", { name: "A local recommendation" })).toBeVisible();
  await expect(page.getByText("Focus · Asking what’s nearby with es gibt")).toBeVisible();
});

test("A2 adjective endings use an open topic without the shopping lesson exclusions", async ({ page }) => {
  await page.goto("/?tab=grammar&level=A2#lessons");
  const catalogue = page.getByRole("region", { name: "Practice" });
  await catalogue.getByRole("searchbox").fill("A2-20");
  await catalogue.locator(".library-scenario").filter({ hasText: "Picking a winter coat" }).getByText("Start").click();
  await expect(page.getByRole("heading", { name: "Picking a winter coat" })).toBeVisible();
  await expect(page.getByText("Focus · Describing clothes after einen")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("list", { name: "Vocabulary targets" })).toHaveCount(0);
});

test("start a B1 situation from a bookmarked topic on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/?tab=grammar&level=B1#lessons");
  const catalogue = page.getByRole("region", { name: "Practice" });
  await expect(page.evaluate(() => document.documentElement.scrollWidth)).resolves.toBeLessThanOrEqual(360);
  await page.goto("/?tab=grammar&level=B1&topic=B1-20#lessons");
  await catalogue.locator(".library-scenario").filter({ hasText: "Explaining who manages your holiday flat" }).getByText("Start").click();
  await expect(page.getByRole("heading", { name: "Explaining who manages your holiday flat" })).toBeVisible();
  await expect(page.getByText("Focus · Describing things after mit dem or mit der")).toBeVisible();
});

test("grammar panels stay inside the card and direct starts use only the selected scenario and grammar topic", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/grammar?level=A1");
  const card = page.locator(".library-card");
  await page.route("**/api/sessions", route => route.fulfill({ status: 503, json: { message: "Unavailable" } }));
  const request = page.waitForRequest("**/api/sessions");
  await card.locator(".library-scenario").filter({ hasText: "A family photo" }).getByText("Start").click();
  expect((await request).postDataJSON()).toEqual({
    unitId: "a1-u03-family", scenarioId: "photo", grammarId: "A1-01",
  });
  await expect(card.getByText(/Unavailable/)).toBeVisible();
});
