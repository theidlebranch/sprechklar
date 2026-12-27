import { expect, test } from "@playwright/test";

test("Usage supports date ranges, keyboard exploration and model details", async ({page}) => {
  await page.setViewportSize({width:360,height:800});
  await page.goto("/metrics/preview");
  await expect(page).toHaveURL(/\/usage\/preview$/);
  await expect(page.getByRole("heading",{name:"Usage"})).toBeVisible();
  await expect(page.locator(".usage-total")).toContainText(/total tokens · [\d,]+ calls/, {useInnerText:true});
  await page.getByRole("button",{name:"total tokens"}).hover();
  await expect(page.getByRole("tooltip")).toContainText("Cached input counts once");
  await page.getByRole("button",{name:"total tokens"}).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("tooltip")).toContainText("including retries");
  await page.keyboard.press("Escape");
  await expect(page.locator(".usage-plot path").last()).toHaveAttribute("d", /C/);
  const slider = page.getByRole("slider",{name:"Explore daily tokens"});
  await expect(slider).toHaveAttribute("max","29");
  await slider.press("ArrowLeft");
  await expect(slider).toHaveValue("28");
  for (const days of [7,90]) {
    await page.getByRole("radio",{name:days+" days"}).check();
    await expect(slider).toHaveAttribute("max", String(days-1));
  }
  await page.getByRole("radio",{name:"By model"}).check();
  const first = page.locator(".usage-list details").first();
  await expect(first.locator(".token-counts").first()).toContainText("Cached input");
  await expect(page.locator(".usage-columns")).toHaveText("ModelCallsTokensShare");
  await expect(first.locator(".token-counts")).toContainText("Typical (median)");
  await expect(first.locator(".usage-detail")).toContainText("Tasks using this model");
  await expect(first.locator(".usage-detail div").first()).toBeVisible();
  await first.locator(":scope > summary").click();
  await expect(first.locator(".token-counts").first()).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});
