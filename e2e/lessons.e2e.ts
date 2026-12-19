import { expect, test } from "@playwright/test";

test("lesson setup follows the scenario through reload and starts with a partner greeting", async ({page}) => {
  await page.goto("/lessons");
  await expect(page.getByText("Recommended")).toHaveCount(1);
  await expect(page.locator(".lesson-picker select, .lesson-picker .select-trigger")).toHaveCount(0);
  const family = page.locator(".lesson-picker").filter({hasText:"Family & languages"});
  await family.getByText("Words", {exact:true}).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Words to practise").fill("Familie");
  await dialog.getByRole("button", {name:"Add", exact:true}).click();
  await dialog.getByLabel("Present tense").check();
  await dialog.getByRole("switch").check();
  await dialog.getByLabel("Remember for this scenario").check();
  await dialog.getByText("Done").click();
  await family.getByText(/All scenarios/).click();
  await dialog.getByText("Who can translate?").click();
  await expect(family.getByText("You open")).toBeVisible();
  await page.reload();
  await expect(family.getByText("Partner opens")).toBeVisible();
  await expect(family.getByText("Words: 1")).toBeVisible();
  await expect(family.getByText("Present tense")).toBeVisible();
  await family.getByText("Start", {exact:true}).click();
  await expect(page.getByRole("list", { name: "Messages" })).toContainText(/Hallo!|Guten Tag!/);
  await expect(page.getByLabel("Your message")).toBeEditable();
});

test("the scenario picker stays inside its card on desktop and mobile", async ({ page }) => {
  await page.goto("/lessons");
  const card = page.locator(".lesson-picker").first();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await card.getByText(/All scenarios/).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect.poll(async () => {
      const area = await card.boundingBox();
      const bounds = await dialog.boundingBox();
      return area && bounds && Math.abs(area.x - bounds.x) < 1 && Math.abs(area.y - bounds.y) < 1 &&
        bounds.width <= area.width + 1 && bounds.height <= area.height + 1;
    }).toBe(true);
    await page.keyboard.press("Escape");
  }
});
