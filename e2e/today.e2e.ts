import { expect, test } from "@playwright/test";

test("Today switches lesson levels and opens custom practice directly", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Practice" })).toHaveCount(0);
  await page.getByRole("link", { name: "Practice" }).click();
  const catalogue = page.getByRole("region", { name: "Practice" });
  await catalogue.getByRole("link", { name: "A2" }).click();
  await expect(catalogue.locator(".library-group").getByText("Talking about jobs")).toBeVisible();
  await expect(catalogue.locator(".library-group").getByText("Greetings")).toBeHidden();
  await catalogue.getByRole("link", { name: "A1" }).click();
  await expect(catalogue.locator(".library-group").getByText("Greetings")).toBeVisible();

  await page.getByRole("link", { name: "Today", exact: true }).click();
  await expect(page.getByRole("form", { name: "Create a conversation" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: /Conversation partner/ })).toBeEditable();
  await expect(page.locator(".today-feature")).toHaveCount(0);
});
