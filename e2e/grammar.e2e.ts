import { expect, test } from "@playwright/test";

test("grammar search filters the available conversations by level", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await page.getByRole("link", { name: "Browse grammar", exact: true }).click();
  const catalogue = page.getByRole("region", { name: "Explore grammar" });
  await expect(catalogue.getByText(/of 21 topics practised/)).toBeVisible();
  await expect(catalogue.getByRole("button", { name: "Start", exact: true })).toHaveCount(21);
  const search = catalogue.getByRole("searchbox");
  await search.fill("Akkusativ");
  await expect(catalogue.getByRole("link", { name: "Nominative and accusative" })).toBeVisible();
  await search.fill("separable verbs");
  await expect(catalogue.getByText("Trennbare Verben")).toBeVisible();
  await search.fill("A1-12");
  await expect(catalogue.getByText("Talking about skills with können")).toBeVisible();
  await search.fill("No such topic");
  await expect(catalogue.getByRole("status")).toContainText("No matching A1 topics");
  await catalogue.getByRole("link", { name: "A2", exact: true }).click();
  await expect(catalogue.getByText(/of 24 topics practised/)).toBeVisible();
  await search.fill("A2-20");
  await expect(catalogue.getByText("Adjektivendungen")).toBeVisible();
  await expect(catalogue.getByRole("button", { name: "Start", exact: true })).toHaveCount(1);
  await catalogue.getByRole("link", { name: "B1", exact: true }).click();
  await expect(catalogue.getByText(/of 27 topics practised/)).toBeVisible();
  await expect(page.evaluate(() => document.documentElement.scrollWidth)).resolves.toBeLessThanOrEqual(360);
  await page.getByRole("link", { name: "Browse lessons", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Explore lessons" })).toBeVisible();
});

test("bookmark a topic, start the chosen conversation", async ({ page }) => {
  await page.goto("/?tab=grammar&level=A1#lessons");
  await page.getByRole("link", { name: "Nominative and accusative" }).click();
  await expect(page).toHaveURL(/topic=A1-07$/);
  await page.reload();
  const catalogue = page.getByRole("region", { name: "Explore grammar" });
  await expect(catalogue.getByRole("searchbox")).toHaveValue("A1-07");
  await catalogue.getByRole("button", { name: /All scenarios/ }).click();
  await catalogue.getByRole("button", { name: "A local recommendation" }).click();
  await catalogue.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("heading", { name: "A local recommendation" })).toBeVisible();
  await expect(page.getByText("Focus · Asking what’s nearby with es gibt")).toBeVisible();
});

test("A2 adjective endings use an open topic without the shopping lesson exclusions", async ({ page }) => {
  await page.goto("/?tab=grammar&level=A2#lessons");
  const catalogue = page.getByRole("region", { name: "Explore grammar" });
  await expect(catalogue.getByRole("button", { name: "Start", exact: true })).toHaveCount(24);
  await catalogue.getByRole("searchbox").fill("A2-20");
  await catalogue.getByRole("button", { name: /All scenarios/ }).click();
  await catalogue.getByRole("button", { name: "Picking a winter coat" }).click();
  await catalogue.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Picking a winter coat" })).toBeVisible();
  await expect(page.getByText("Focus · Describing clothes after einen")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("list", { name: "Vocabulary targets" })).toHaveCount(0);
});

test("start a B1 situation from a bookmarked topic on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/?tab=grammar&level=B1#lessons");
  const catalogue = page.getByRole("region", { name: "Explore grammar" });
  await expect(catalogue.getByRole("button", { name: "Start", exact: true })).toHaveCount(27);
  await expect(page.evaluate(() => document.documentElement.scrollWidth)).resolves.toBeLessThanOrEqual(360);
  await page.goto("/?tab=grammar&level=B1&topic=B1-20#lessons");
  await catalogue.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Explaining who manages your holiday flat" })).toBeVisible();
  await expect(page.getByText("Focus · Describing things after mit dem or mit der")).toBeVisible();
});

test("grammar panels stay inside the card and direct starts use only the selected scenario and grammar topic", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/grammar?level=A1");
  const cards = page.locator(".lesson-picker");
  const card = cards.first();
  const scenarios = card.getByRole("button", { name: /All scenarios/ });
  await expect(scenarios).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const neighbour = await cards.nth(1).boundingBox();
  const before = await card.boundingBox();
  await scenarios.click();
  const panel = card.locator(".lesson-panel");
  await expect(panel).toBeVisible();
  expect(await cards.nth(1).boundingBox()).toEqual(neighbour);
  expect((await card.boundingBox())?.y).toBe(before?.y);
  await scenarios.click();
  await expect(panel).toHaveCount(0);
  await scenarios.click();
  await expect(card.getByText(/Suggested for you|You start|Grammar focus/)).toHaveCount(0);
  await page.route("**/api/sessions", route => route.fulfill({ status: 503, json: { message: "Unavailable" } }));
  const request = page.waitForRequest("**/api/sessions");
  await panel.locator(".scenario-option").filter({ hasText: "A family photo" }).getByText("Start").click();
  expect((await request).postDataJSON()).toEqual({
    unitId: "a1-u03-family", scenarioId: "photo", grammarId: "A1-01",
  });
  await expect(card.getByText(/Unavailable/)).toBeVisible();
});
