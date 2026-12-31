import manifest from "../package.json" with { type: "json" };
import { expect, test } from "@playwright/test";

test("one button toggles between light and dark across screens", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const html = page.locator("html");
  await page.getByRole("button", { name: "Account menu" }).click();
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toHaveText("Theme");
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(html).toHaveCSS("color-scheme", "light");
  await page.getByRole("link", { name: "Progress", exact: true }).click();
  await page.reload();
  await expect(html).toHaveCSS("color-scheme", "light");
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await page.goto("/preview/practice");
  await expect(html).toHaveCSS("color-scheme", "dark");
  const send = page.getByRole("button", { name: "Send message" });
  await expect(send).toHaveCSS("background-color", "rgb(255, 211, 114)");
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(html).toHaveCSS("color-scheme", "light");
  await expect(send).toHaveCSS("background-color", "rgb(255, 211, 114)");
});

test("the browser tab uses the speech bubble", async ({ page }) => {
  await page.goto("/");
  const icon = page.locator('link[rel="icon"][href*="icon.svg"]');
  await expect(icon).toHaveCount(1);
  expect((await page.request.get("/icon.svg")).headers()["content-type"]).toContain("image/svg+xml");
});

test("Command+B retains a working icon rail across navigation", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  const version = page.locator(".app-header-brand small");
  await expect(version).toHaveText(`v${manifest.version}`);
  await expect(version).toBeVisible();
  expect(await version.evaluate(element => element.getBoundingClientRect().right <=
    document.querySelector(".app-header-toggle")!.getBoundingClientRect().left)).toBe(true);
  const lessons = nav.getByRole("link", { name: "Practice" });
  await expect(lessons.locator("span")).toBeVisible();
  await expect(lessons.locator("svg")).toBeVisible();
  await expect(page.getByRole("form", { name: "Create a conversation" })).toHaveCSS("border-radius", "6px");
  await page.keyboard.press("Control+b");
  await expect(lessons.locator("span")).toBeVisible();
  await page.keyboard.press("Meta+b");
  await expect(version).toBeHidden();
  await expect(lessons.locator("span")).toBeHidden();
  await expect(lessons.locator("svg")).toBeVisible();
  await lessons.click();
  await expect(page.getByRole("heading", { name: "Practice" })).toBeVisible();
  await page.getByRole("button", { name: "Expand sidebar" }).click();
  await expect(lessons.locator("span")).toBeVisible();
});

test("account controls work on mobile and dismiss with Escape", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/history");
  const trigger = page.getByRole("button", { name: "Account menu" });
  await trigger.click();
  const menu = page.getByRole("group", { name: "Account" });
  await expect(menu.getByRole("link", { name: "Settings" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "About" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Users" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
});

test("Memory opens from the sidebar and offers an icon download", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.locator("main").getByRole("link", { name: /Memory/ })).toHaveCount(0);
  const memory = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Memory" });
  await memory.click();
  await expect(memory).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Memory");
  const download = page.getByRole("link", { name: "Export learning memory" });
  await expect(download.locator("svg")).toBeVisible();
  await expect(download).toHaveText("");
  await expect(download).toHaveAttribute("download", "");
  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: 800 });
    const ring = page.getByRole("button", { name: /Modal verbs/ }).first();
    await expect(ring.locator("circle[data-result]")).toHaveCount(10);
    await expect(page.evaluate(() => document.documentElement.scrollWidth)).resolves.toBeLessThanOrEqual(width);
    await ring.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(ring).toBeFocused();
  }
});

test("sidebar pages align their titles and content at wide and narrow widths", async ({ page }) => {
  for (const width of [1600, 390]) {
    await page.setViewportSize({ width, height: 800 });
    const layouts = [];
    for (const path of ["/", "/lessons", "/grammar", "/vocabulary", "/progress", "/history", "/memory", "/settings", "/about", "/usage"]) {
      await page.goto(path);
      layouts.push(await page.locator("main h1").evaluate(title => {
        const { x, y } = title.getBoundingClientRect();
        const { width } = title.closest("main")!.getBoundingClientRect();
        return { x, y, width, font: getComputedStyle(title).fontSize };
      }));
    }
    const [today, lessons, grammar, ...others] = layouts;
    expect(lessons).toEqual(grammar);
    expect(lessons?.width).toEqual(today?.width);
    for (const layout of others) {
      expect(layout).toEqual(others[0]);
      expect(layout.width).toEqual(today?.width);
      expect(layout.x).toEqual(today?.x);
    }
  }
});
