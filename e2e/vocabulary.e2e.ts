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

test("Essentials keeps search private and opens setup inline", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/vocabulary");
  await page.getByRole("searchbox").fill("möchte");
  expect(new URL(page.url()).search).toBe("");
  await page.getByRole("button", { name: "Details for Ich möchte" }).click();
  await page.getByRole("button", { name: "Practise this" }).click();
  await expect(page.getByRole("button", { name: "Remove Ich möchte" })).toBeVisible();
  await page.getByRole("button", { name: "Grammar focus" }).click();
  await expect(page.getByRole("combobox", { name: "Grammar focus" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("combobox", { name: "Grammar focus" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Practise this" })).toBeVisible();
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

test("added words survive reload and reach the conversation checklist", async ({ page }) => {
  await page.goto("/vocabulary?deck=My%20words");
  const targets = ["der Bahnhof", "die Fahrkarte", "umsteigen", "der Zug", "die Reise"];
  for (const word of targets) {
    await page.getByRole("button", { name: "Add a word" }).click();
    await page.getByLabel("German", { exact: true }).fill(word);
    await page.getByRole("button", { name: "Save word" }).click();
    await expect(page.getByRole("button", { name: "Save word" })).toHaveCount(0);
  }
  await page.reload();
  for (const word of targets) await page.getByLabel("Select " + word, { exact: true }).check();
  await page.getByRole("button", { name: "Practise these words" }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("list", { name: "Vocabulary targets" }).getByRole("listitem")).toHaveText(targets);
});

test("My words paginates search results and retains selections across pages", async ({ page }) => {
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
  await expect(page.getByRole("checkbox")).toHaveCount(15);
  const first = page.getByRole("checkbox").first();
  await first.check();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByRole("checkbox")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Next page" })).toBeDisabled();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Previous page" }).click();
  await expect(first).toBeChecked();
  await expect(page.getByText(/2 of 5 selected/)).toBeVisible();
  await page.getByRole("button", { name: "Next page" }).click();
  await search.fill("Wiese");
  await expect(page.getByRole("checkbox", { name: "Select Wiese", exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Vocabulary pages" })).toHaveCount(0);
  await expect(heading).toHaveText(total);
});
