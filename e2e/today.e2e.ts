import { expect, test } from "@playwright/test";

test("Today switches lesson levels and opens custom practice directly", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Explore lessons" })).toHaveCount(0);
  await page.getByRole("link", { name: "Browse lessons" }).click();
  const catalogue = page.getByRole("region", { name: "Explore lessons" });
  await catalogue.getByRole("button", { name: "A2" }).click();
  await expect(catalogue.getByText("Talking about jobs", { exact: true })).toBeVisible();
  await expect(catalogue.getByText("Greetings", { exact: true })).toBeHidden();
  await catalogue.getByRole("button", { name: "A1" }).click();
  await expect(catalogue.getByText("Greetings", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Today", exact: true }).click();
  await expect(page.getByRole("form", { name: "Create a conversation" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: /Conversation partner/ })).toBeEditable();
  await expect(page.locator(".today-feature")).toHaveCount(0);
});
