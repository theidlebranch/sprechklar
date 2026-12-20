import { expect, test } from "@playwright/test";

test("personal progress supports keyboard exploration and a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/progress");
  await expect(page.getByRole("navigation", { name: "Progress", exact: true }).getByRole("button")).toHaveText(["Overview", "History"]);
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
  if (await page.getByRole("slider").count()) {
    await page.getByRole("button", { name: "14 days" }).click();
    const chart = page.getByRole("slider");
    await expect(chart).toHaveAttribute("max", "13");
    await chart.press("ArrowLeft");
    await expect(chart).toHaveValue("12");
    await page.getByRole("button", { name: "Used in 2+ conversations" }).click();
    await expect(chart).toHaveAttribute("aria-valuetext", /reused word forms/);
    await expect(page.getByText(/Reuse alone/)).toBeVisible();
    await page.getByRole("button", { name: "All forms" }).click();
    await expect(chart).toHaveAttribute("max", "13");
  } else {
    await expect(page.getByText("Watch your vocabulary grow")).toBeVisible();
  }
  await page.getByText("All 47 phrases").click();
  const unseen = page.locator(".progress-list details").filter({ hasText: "Still to try" });
  await unseen.locator("summary").click();
  await expect(unseen).toHaveAttribute("open", "");
  const calendar = page.getByRole("group", { name: /Daily practice/ });
  const selected = calendar.getByRole("button", { pressed: true });
  const day = await selected.getAttribute("aria-label");
  await selected.press("ArrowLeft");
  await expect(selected).not.toHaveAttribute("aria-label", day!);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
