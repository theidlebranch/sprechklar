import { expect, test } from "@playwright/test";

test("the local landing scene can pause and leads to Today", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/signin");
  await expect(page.getByRole("heading", { name: "Sprechklar" })).toBeVisible();
  await page.getByRole("button", { name: "Pause animation" }).click();
  await expect(page.locator("main")).toHaveAttribute("data-paused", "true");
  await expect(page.getByRole("link", { name: "Start practising" })).toHaveAttribute("href", "/");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.getByRole("button", { name: "Pause animation" })).toBeHidden();
});
