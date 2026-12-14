import { expect, test } from "@playwright/test";

test("personal progress supports keyboard exploration and a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/progress");
  await expect(page.getByText("Distinct word forms", { exact: true })).toBeVisible();
  await page.getByText("How we count your practice").click();
  await expect(page.getByText(/Prompted and corrected/)).toBeVisible();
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
  await expect(page.getByText(/A fixed list of 47/)).toBeVisible();
  const unseen = page.locator("details").filter({ hasText: "Not yet used" });
  await unseen.locator("summary").click();
  await expect(unseen).toHaveAttribute("open", "");
  const calendar = page.getByRole("group", { name: /Daily practice/ });
  const selected = calendar.getByRole("button", { pressed: true });
  const day = await selected.getAttribute("aria-label");
  await selected.press("ArrowLeft");
  await expect(selected).not.toHaveAttribute("aria-label", day!);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
