import { expect, test } from "@playwright/test";

test("vocabulary search and collections are usable without private exports", async ({page}) => {
  await page.setViewportSize({width: 375, height: 780});
  await page.goto("/");
  await page.getByRole("link", {name: "Words", exact: true}).click();
  await expect(page.getByRole("heading", { name: "Everyday expressions (47)" })).toBeVisible();
  await expect(page.getByText("3+ conversations", {exact: true})).toBeVisible();
  await page.getByRole("searchbox").fill("möchte");
  await expect(page.getByText("Ich möchte", {exact:true})).toBeVisible();
  for (const deck of ["A1","A2","B1"]) {
    await page.getByRole("link", {name: deck, exact: true}).click();
    await expect(page.getByRole("heading", {name: "Nicos Weg · " + deck})).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  }
});

test("Essentials keeps search private and shows details without practice controls", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/vocabulary");
  await page.getByRole("searchbox").fill("möchte");
  expect(new URL(page.url()).search).toBe("");
  await page.getByRole("button", { name: "Details for Ich möchte" }).click();
  await expect(page.getByRole("button", { name: "Practise this" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("About explains the source and links back to the collection", async ({ page }) => {
  await page.goto("/vocabulary");
  await page.getByRole("link", { name: "How we chose them" }).click();
  await expect(page.locator("#essentials")).toContainText("short phrases");
  await expect(page.locator("#word-forms")).toContainText("ging");
  await page.getByRole("link", { name: "Explore Essentials" }).click();
  await expect(page.getByRole("heading", { name: "Everyday expressions" })).toBeVisible();
});

test("old glossary links lead to the practice guide", async ({ page }) => {
  await page.goto("/glossary");
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole("heading", { name: "How we count your practice" })).toBeVisible();
  await expect(page.getByText(/Prompted and corrected/)).toBeVisible();
});

test("My words paginates search results without selection controls", async ({ page }) => {
  const words = ["Haus", "Baum", "Garten", "Blume", "Wind", "Wolke", "Himmel", "Erde",
    "Sonne", "Wasser", "Tal", "Berg", "Wald", "Wiese", "Fluss", "See"];
  for (const label of words) {
    const response = await page.request.post("/api/words", { data: { label, meaning: "nature" } });
    expect(response.ok()).toBe(true);
  }
  await page.goto("/vocabulary?deck=My%20words");
  const heading = page.getByRole("heading", { name: /Personal collection \(\d+\)/ });
  const total = await heading.innerText();
  const search = page.getByRole("searchbox");
  await search.fill("nature");
  await expect(page.getByText(/used in conversations/)).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Practise|Add a word/ })).toHaveCount(0);
  await expect(page.locator(".word-entry")).toHaveCount(15);
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.locator(".word-entry")).toHaveCount(1);
  await search.fill("Wiese");
  await expect(page.getByText("Wiese", { exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Vocabulary pages" })).toHaveCount(0);
  await expect(heading).toHaveText(total);
});
