import { expect, test } from "@playwright/test";

test("one button toggles between light and dark across screens", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const html = page.locator("html");
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(html).toHaveCSS("color-scheme", "light");
  await page.getByRole("link", { name: "Progress", exact: true }).click();
  await page.reload();
  await expect(html).toHaveCSS("color-scheme", "light");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await page.goto("/preview/practice");
  await expect(html).toHaveCSS("color-scheme", "dark");
});
