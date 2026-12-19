import { expect, test } from "@playwright/test";

test("session setup escapes cards, remembers a scenario and previews one object", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/preview/ui");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const panel = page.getByRole("dialog", { name: "Session setup" });
  await button("Customise").click();
  await expect(panel).toBeInViewport({ ratio: 1 });
  await expect(page.locator("body > [popover]:popover-open")).toHaveCount(1);
  const input = page.getByLabel("Words to practise");
  await input.fill("Milch");
  await button("Add").click();
  await input.fill("milch!");
  await expect(button("Add")).toBeDisabled();
  for (const word of ["Tee", "Zug", "Kaffee", "Kuchen"]) {
    await input.fill(word);
    await button("Add").click();
  }
  await expect(input).toHaveCount(0);
  await page.getByLabel("Grammar focus").selectOption("dative");
  await page.getByRole("switch").check();
  await page.getByLabel("Remember for this scenario").check();
  await button("Done").click();
  await page.reload();
  await button("Words: 5").click();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await button("Start").click();
  await expect(page.locator("pre")).toContainText('"partnerFirst": true');
  await expect(page.locator("pre")).toContainText('"saveToMyWords": true');
  await button("Grammar: Dative").click();
  await page.getByLabel("Remember for this scenario").uncheck();
  await button("Done").click();
  await page.getByLabel("Scenario", { exact: true }).first().click();
  const option = page.getByRole("option", { name: "Buy a train ticket" });
  await expect(option).toBeInViewport();
  await option.click();
  await expect(button("Customise")).toBeVisible();
  await page.reload();
  await expect(button("Customise")).toBeVisible();
  await button("View progress key").click();
  await expect(page.getByRole("dialog", { name: "Learning progress" })).toBeVisible();
});

test("the shared type scale and both themes work at desktop and mobile widths", async ({ page }) => {
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/preview/ui", "/preview/practice"]) {
      await page.goto(path);
      await expect(page.locator("main")).toBeVisible();
      await expect(page.locator("body")).toHaveCSS("font-size", "16px");
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      if (path === "/preview/ui") {
        await expect(page.getByRole("button", { name: "Customise" })).toHaveCSS("font-size", "14px");
        const badge = page.getByText("Shaky", { exact: true }).last();
        await expect(badge).toHaveCSS("font-size", "13px");
        await page.emulateMedia({ colorScheme: "dark" });
        const dark = await badge.evaluate(node => getComputedStyle(node).color);
        await page.emulateMedia({ colorScheme: "light" });
        await expect(badge).not.toHaveCSS("color", dark);
      }
    }
  }
});
