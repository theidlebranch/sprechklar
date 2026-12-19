import { expect, test } from "@playwright/test";

test("vocabulary search and collections are usable without private exports", async ({page}) => {
  await page.setViewportSize({width: 375, height: 780});
  await page.goto("/");
  await page.getByRole("link", {name: "Vocabulary", exact: true}).click();
  await page.getByRole("searchbox").fill("möchte");
  await expect(page.getByText("Ich möchte", {exact:true})).toBeVisible();
  for (const deck of ["A1","A2","B1"]) {
    await page.getByRole("link", {name: deck, exact: true}).click();
    await expect(page.getByRole("heading", {name: "Nicos Weg · " + deck})).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  }
});

test("Essentials paginates, resets on search and keeps the search private", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/vocabulary");
  await expect(page.getByRole("link", { name: "How we chose them" })).toHaveAttribute("href", "/about#essentials");
  await expect(page.locator("summary")).toHaveCount(20);
  await page.getByRole("button", { name: "Page 2", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("21–40 of");
  await page.getByRole("searchbox").fill("möchte");
  await expect(page.locator("summary")).toHaveCount(1);
  expect(new URL(page.url()).search).toBe("");
  await page.getByRole("searchbox").clear();
  await expect(page.getByRole("status")).toContainText("1–20 of");
  await page.getByRole("button", { name: "Next page" }).click();
  await page.locator("summary").first().click();
  await page.getByRole("link", { name: "My words" }).click();
  await page.waitForURL(/deck=My/);
  await page.goBack();
  await expect(page.getByRole("status")).toContainText("21–40 of");
  await expect(page.locator("details[open]")).toHaveCount(1);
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
