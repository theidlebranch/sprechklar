import { expect, test } from "@playwright/test";

test("lesson setup follows the scenario through reload and starts with a partner greeting", async ({page}) => {
  await page.goto("/lessons");
  await expect(page.getByText("Recommended")).toHaveCount(1);
  await expect(page.locator(".lesson-picker select, .lesson-picker .select-trigger")).toHaveCount(0);
  const family = page.locator(".lesson-picker").filter({hasText:"Family & languages"});
  await family.getByText("Words", {exact:true}).click();
  const panel = page.locator(".lesson-panel");
  await panel.getByLabel("Words to practise").fill("Familie");
  await panel.getByRole("button", {name:"Add", exact:true}).click();
  await family.getByText("Grammar focus").click();
  await panel.getByLabel("Present tense").check();
  await family.getByText("You start").click();
  await panel.getByLabel("Partner", {exact:true}).check();
  await panel.getByLabel("Remember for this scenario").check();
  await family.getByText("Partner starts").click();
  await family.getByText(/All scenarios/).click();
  await panel.getByText("Who can translate?").click();
  await expect(family.getByText("You start")).toBeVisible();
  await page.reload();
  await expect(family.getByText("Partner starts")).toBeVisible();
  await expect(family.getByText("Words: 1")).toBeVisible();
  await expect(family.getByText("Present tense")).toBeVisible();
  await family.getByText("Start", {exact:true}).click();
  await expect(page.getByRole("list", { name: "Messages" })).toContainText(/Hallo!|Guten Tag!/);
  await expect(page.getByLabel("Your message")).toBeEditable();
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
    for (const name of [/All scenarios/, /^Words$/, /^Grammar focus$/, /^You start$/]) {
      const button = card.getByRole("button", { name });
      await button.click();
      await expect(panel).toBeVisible();
      await expect(button).toHaveAttribute("aria-expanded", "true");
      const area = await card.boundingBox();
      const bounds = await panel.boundingBox();
      expect(area!.y).toBe(before!.y);
      expect(area!.height).toBeGreaterThan(before!.height);
      expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(area!.y + area!.height);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(area!.x + area!.width);
      if (width === 1440) expect(await cards.nth(1).boundingBox()).toEqual(neighbour);
      await button.click();
      await expect(panel).toHaveCount(0);
      expect(await card.boundingBox()).toEqual(before);
    }
    await trigger.click();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await expect(panel).toHaveCount(0);
  }
});
