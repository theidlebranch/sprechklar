import { expect, test } from "@playwright/test";

test("lesson starts include only the selected scenario and unit", async ({ page }) => {
  await page.goto("/lessons");
  await page.getByRole("button", { name: /Family & languages/ }).click();
  await page.route("**/api/sessions", route => route.fulfill({ status: 503, json: { message: "Unavailable" } }));
  const request = page.waitForRequest("**/api/sessions");
  await page.locator(".library-scenario").filter({ hasText: "A family photo" }).getByText("Start").click();
  expect((await request).postDataJSON()).toEqual({ unitId: "a1-u03-family", scenarioId: "photo" });
  await expect(page.getByText(/Unavailable/)).toBeVisible();
});

test("one scenario panel moves above the list on mobile", async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/practice");
    const family = page.getByRole("button", { name: /Family & languages/ });
    await family.click();
    const panel = page.locator(".library-card");
    await expect(panel.getByRole("heading")).toHaveText("Family & languages");
    const box = (await panel.boundingBox())!;
    const row = (await family.boundingBox())!;
    if (width === 1440) expect(box.x).toBeGreaterThan(row.x + row.width);
    else expect(box.y + box.height).toBeLessThan(row.y);
    await expect(panel.getByText("A family photo")).toBeVisible();
  }
});
