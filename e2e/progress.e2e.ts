import { expect, test } from "@playwright/test";

test("personal progress supports keyboard exploration and a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/progress");
  await expect(page.getByText("Words used", { exact: true })).toBeVisible();
  await expect(page.getByText("How we count your practice")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Choose a grammar topic" })).toHaveCount(0);
  const forms = page.getByRole("button", { name: "About Words used" });
  await forms.hover();
  await expect(page.getByRole("tooltip")).toContainText("Each spelling");
  await forms.focus();
  await forms.press("Shift+Tab");
  await expect(page.getByRole("tooltip")).toContainText("Essentials collection");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await expect(page.getByText("How well you know your words")).toBeVisible();
  await page.getByRole("radio", { name: "Speaking details" }).check();
  for (const name of ["Words per reply", "Pause before speaking", "Edits before sending", "Speaking time per day"]) {
    const option = page.getByRole("button", { name: new RegExp(name) });
    await option.click();
    await expect(option).toHaveAttribute("aria-pressed", "true");
    const chart = page.getByRole("slider", { name: "Explore " + name });
    if (await chart.count()) {
      const last = Number(await chart.getAttribute("max"));
      await chart.press("ArrowLeft");
      await expect(chart).toHaveValue(String(last - 1));
    } else {
      await expect(page.locator(".trend")).toContainText("to see a trend");
    }
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole("radio", { name: "Overview" }).check();
  await expect(page.locator(".progress-list, #essentials, #recall")).toHaveCount(0);
  const calendar = page.getByRole("group", { name: /Daily practice/ });
  const selected = calendar.getByRole("button", { pressed: true });
  const day = await selected.getAttribute("aria-label");
  await selected.press("ArrowLeft");
  await expect(selected).not.toHaveAttribute("aria-label", day!);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
