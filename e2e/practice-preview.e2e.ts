import { expect, test } from "@playwright/test";

test("the scripted preview allows trying practice without saving a session", async ({ page }) => {
  const calls: string[] = [];
  page.on("request", request => {
    if (new URL(request.url()).pathname.startsWith("/api/sessions")) calls.push(request.url());
  });
  await page.goto("/preview/practice");
  await expect(page.getByRole("heading", { name: "Coffee and cake" })).toBeVisible();
  await expect(page.getByText(/Scripted replies/)).toBeVisible();
  await page.getByText("Grammar hint").click();
  await expect(page.getByText(/Ich esse gern Reis/)).toBeVisible();
  await page.getByText("Grammar hint").click();
  await page.getByText("Essential expressions").click();
  await expect(page.getByText("Ich esse gern", { exact: true })).toBeVisible();
  await page.getByText("Essential expressions").click();
  await page.getByRole("button", { name: "Say it more simply" }).last().click();
  await expect(page.getByText("Möchten Sie Kuchen?")).toBeVisible();
  await page.setViewportSize({ width: 360, height: 740 });
  const input = page.getByLabel("Your message");
  await input.fill("Ich esse gern Kuchen.");
  await input.press("Enter");
  await expect(page.getByText(/Wir haben heute Apfelkuchen/)).toBeVisible();
  await input.fill("Ja, bitte!");
  await input.press("Enter");
  await page.getByRole("button", { name: "Start preview again" }).click();
  await expect(page.locator(".transcript li")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  expect(calls).toEqual([]);
});
