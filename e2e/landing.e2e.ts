import { expect, test } from "@playwright/test";

test("the local landing scene can pause and leads to Today", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/signin");
  await expect(page.getByRole("heading", { name: /Speak German/ })).toBeVisible();
  const bubble = page.locator("main span[lang=de]");
  await expect(bubble).toBeVisible();
  for (const ms of [899, 900, 1350, 1800, 2250, 2699, 2700, 18901]) {
    const frame = await bubble.evaluate((element, time) => {
      const learner = element.parentElement!;
      const animation = learner.getAnimations()[0]!;
      animation.pause();
      animation.currentTime = time;
      return {
        waving: parseFloat(getComputedStyle(learner).backgroundPositionX) > 50,
        speaking: getComputedStyle(element).visibility === "visible",
      };
    }, ms);
    const waving = ms % 18000 >= 900 && ms % 18000 < 2700;
    expect(frame).toEqual({ waving, speaking: waving });
  }
  await page.getByRole("button", { name: "Pause animation" }).click();
  await expect(page.locator("main")).toHaveAttribute("data-paused", "true");
  await expect(page.getByRole("link", { name: "Start practising" })).toHaveAttribute("href", "/");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.getByRole("button", { name: "Pause animation" })).toBeHidden();
});
