import { expect, test } from "@playwright/test";

test("short titles leave room for the lesson illustration on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await page.goto("/");
  await page.locator("#suggestion").evaluate(title => { title.textContent = "Tea"; });
  const art = await page.locator('.today-feature .today-art').boundingBox();
  const task = await page.locator("#suggestion + p").boundingBox();
  expect(task!.y).toBeGreaterThanOrEqual(art!.y + art!.height);
});

test("Today switches lesson levels and starts the featured conversation", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Explore lessons" })).toHaveCount(0);
  await page.getByRole("link", { name: "Browse lessons" }).click();
  const catalogue = page.getByRole("region", { name: "Explore lessons" });
  await catalogue.getByRole("button", { name: "A2" }).click();
  await expect(catalogue.getByText("At the restaurant", { exact: true })).toBeVisible();
  await expect(catalogue.getByText("Greetings", { exact: true })).toBeHidden();
  await catalogue.getByRole("button", { name: "A1" }).click();
  await expect(catalogue.getByText("Greetings", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Today", exact: true }).click();
  const suggested = await page.locator("#suggestion").innerText();
  await page.getByRole("button", { name: "Start conversation", exact: true }).click();
  await expect(page.getByRole("heading", { name: suggested, exact: true })).toBeVisible();
});

test("Today keeps setup inline and create collapsed", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Start conversation" })).toHaveCount(1);
  await expect(page.getByRole("form", { name: "Create a conversation" })).toBeHidden();
  const words = page.getByRole("button", { name: "Words", exact: true });
  await words.click();
  await expect(page.getByLabel("Words to practise", { exact: true })).toBeVisible();
  const speaker = page.getByRole("button", { name: "You start" });
  await speaker.click();
  await expect(words).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Escape");
  await expect(speaker).toHaveAttribute("aria-expanded", "false");
  await expect(speaker).toBeFocused();
});
