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

test("bookmark a topic, check its examples and start the chosen conversation", async ({ page }) => {
  await page.goto("/?tab=grammar&level=A1#lessons");
  await page.getByRole("link", { name: "Nominative and accusative" }).click();
  await expect(page).toHaveURL(/topic=A1-07$/);
  await page.reload();
  const catalogue = page.getByRole("region", { name: "Explore grammar" });
  await expect(catalogue.getByRole("searchbox")).toHaveValue("A1-07");
  await expect(catalogue.getByText("Gibt es hier einen Park?")).toBeHidden();
  await catalogue.getByText("Rule and examples").click();
  await expect(catalogue.getByText("Gibt es hier einen Park?")).toBeVisible();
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
  await catalogue.getByRole("button", { name: "Words", exact: true }).click();
  const field = catalogue.getByLabel("Words to practise");
  for (const word of ["der Mantel", "warm", "tragen"]) {
    await field.fill(word);
    await field.press("Enter");
  }
  await expect(field).toBeHidden();
  await expect(catalogue.getByText("3 / 3")).toBeVisible();
  await catalogue.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Picking a winter coat" })).toBeVisible();
  await expect(page.getByText("Focus · Describing clothes after einen")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Words to practise · 0 of 3")).toBeVisible();
  await expect(page.getByRole("list", { name: "Vocabulary targets" }).getByRole("listitem"))
    .toHaveText(["der Mantel", "warm", "tragen"]);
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

test("grammar panels stay inside the card and direct starts use the selected scenario’s saved setup", async ({ page }) => {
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
  await panel.getByText("A family photo").click();
  await card.getByText("Words", { exact: true }).click();
  await panel.getByLabel("Words to practise").fill("Familie");
  await panel.getByRole("button", { name: "Add", exact: true }).click();
  await card.getByText("Rule and examples").click();
  await expect(panel.getByText("Meine Mutter spricht Deutsch.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(card.getByText("Rule and examples")).toBeFocused();
  await card.getByText(/^(You start|Partner starts)$/).click();
  await panel.getByLabel("Partner", { exact: true }).check();
  await panel.getByLabel("Remember for this scenario").check();
  await page.reload();
  await scenarios.click();
  await panel.getByText("Who can translate?").click();
  await expect(card.getByText("You start")).toBeVisible();
  await scenarios.click();
  await page.route("**/api/sessions", route => route.fulfill({ status: 503, json: { message: "Unavailable" } }));
  const request = page.waitForRequest("**/api/sessions");
  await panel.locator(".scenario-option").filter({ hasText: "A family photo" }).getByText("Start").click();
  expect((await request).postDataJSON()).toEqual({
    unitId: "a1-u03-family", scenarioId: "photo", grammarId: "A1-01", partnerFirst: true, manualTargets: ["Familie"],
  });
  await expect(card.getByText(/Unavailable/)).toBeVisible();
});
