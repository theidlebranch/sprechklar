import { expect, test } from "@playwright/test";

test("lesson starts include only the selected scenario and unit", async ({ page }) => {
  await page.goto("/lessons");
  await expect(page.getByText("Recommended")).toHaveCount(0);
  const family = page.locator(".lesson-picker").filter({ hasText: "Family & languages" });
  await expect(family.getByRole("button")).toHaveCount(2);
  await family.getByText(/All scenarios/).click();
  await family.locator(".scenario-option").getByText("A family photo").click();
  await page.route("**/api/sessions", route => route.fulfill({ status: 503, json: { message: "Unavailable" } }));
  const request = page.waitForRequest("**/api/sessions");
  await family.getByText("Start", { exact: true }).click();
  expect((await request).postDataJSON()).toEqual({ unitId: "a1-u03-family", scenarioId: "photo" });
});

test("controls expand and collapse in the same card without scrolling", async ({ page }) => {
  await page.goto("/lessons");
  const cards = page.locator(".lesson-picker");
  const card = cards.first();
  const panel = card.locator(".lesson-panel");
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const trigger = card.getByRole("button", { name: /All scenarios/ });
    await expect(trigger).toBeVisible();
    const before = await card.boundingBox();
    const neighbour = await cards.nth(1).boundingBox();
    await trigger.click();
    await expect(panel).toBeVisible();
    const area = await card.boundingBox();
    const bounds = await panel.boundingBox();
    expect(area!.y).toBe(before!.y);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(area!.x + area!.width);
    if (width === 1440) expect(await cards.nth(1).boundingBox()).toEqual(neighbour);
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await expect(panel).toHaveCount(0);
  }
});
