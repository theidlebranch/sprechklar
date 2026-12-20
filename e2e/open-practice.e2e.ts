import { expect, test } from "@playwright/test";

test("a level alone starts a conversation and drops the previous level’s grammar", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Create your own", { exact: true }).click();
  const form = page.getByRole("form", { name: "Create a conversation" });
  await form.getByText("More options").click();
  await form.getByLabel("Optional grammar topic").click();
  await page.getByRole("option", { name: /Asking what’s nearby/ }).click();
  await form.getByLabel("Conversation level").click();
  await page.getByRole("option", { name: "B1", exact: true }).click();
  await expect(form.getByText(/Asking what’s nearby/)).toHaveCount(0);
  await form.getByRole("button", { name: "Start conversation" }).click();
  await expect(page.getByRole("heading", { name: "Plans for the weekend" })).toBeVisible();
  await expect(page.getByText("B1", { exact: true })).toBeVisible();
});

test("save, reopen, practise and remove a custom conversation", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await page.getByText("Create your own", { exact: true }).click();
  const form = page.getByRole("form", { name: "Create a conversation" });
  const topic = "Finding a quiet park";
  await form.getByLabel("Topic (optional)").fill(topic);
  await form.getByLabel("Conversation partner").click();
  await page.getByRole("option", { name: "Neighbour" }).click();
  await form.getByText("More options").click();
  await form.getByLabel("Optional grammar topic").click();
  await page.getByRole("option", { name: /Asking what’s nearby/ }).click();
  await form.getByRole("button", { name: "Save setup" }).click();
  const row = page.getByRole("region", { name: "My conversations" }).getByRole("listitem").filter({ hasText: topic });
  await expect(row).toContainText("A1 · Neighbour");
  await expect(page.evaluate(() => document.documentElement.scrollWidth)).resolves.toBeLessThanOrEqual(360);
  await page.reload();
  await row.getByRole("button", { name: "Words to practise" }).click();
  await page.getByRole("dialog").getByLabel("German words or phrases").fill("spazieren gehen");
  await page.getByRole("button", { name: "Done" }).click();
  await row.getByRole("button", { name: "Practise again" }).click();
  await expect(page.getByRole("heading", { name: topic })).toBeVisible();
  await expect(page.getByText(/Focus · Asking what’s nearby/)).toBeVisible();
  await expect(page.getByText("Words to practise · 0 of 1")).toBeVisible();
  await expect(page.getByRole("list", { name: "Vocabulary targets" })).toHaveText("spazieren gehen");
  await page.goto("/");
  await row.getByRole("button", { name: "Remove setup" }).click();
  await expect(row).toHaveCount(0);
  await page.reload();
  await expect(row).toHaveCount(0);
});

test("a failed start keeps the custom topic editable", async ({ page }) => {
  await page.route("**/api/sessions", route => route.fulfill({
    status: 503, json: { code: "MODEL_UNAVAILABLE", message: "Conversation service unavailable." },
  }));
  await page.goto("/");
  await page.getByText("Create your own", { exact: true }).click();
  const form = page.getByRole("form", { name: "Create a conversation" });
  await form.getByLabel("Topic (optional)").fill("At the station");
  await form.getByRole("button", { name: "Start conversation" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Conversation service unavailable.");
  await expect(page.getByRole("link", { name: "Open Settings" })).toBeVisible();
  await expect(form.getByLabel("Topic (optional)")).toHaveValue("At the station");
  await expect(form.getByRole("button", { name: "Start conversation" })).toBeEnabled();
});

test("custom partner and grammar survive saving and starting a conversation", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Create your own", { exact: true }).click();
  const form = page.getByRole("form", { name: "Create a conversation" });
  await form.getByLabel("Topic (optional)").fill("Visiting the museum");
  await form.getByLabel("Conversation partner").click();
  await page.getByRole("option", { name: "Custom", exact: true }).click();
  await form.getByLabel("Custom conversation partner").fill("Museum guide");
  await form.getByText("More options").click();
  await form.getByLabel("Optional grammar topic").click();
  await page.getByRole("option", { name: "Custom", exact: true }).click();
  await form.getByLabel("Custom grammar focus").fill("Questions with wo");
  await form.getByRole("button", { name: "Save setup" }).click();
  const row = page.getByRole("region", { name: "My conversations" }).getByRole("listitem").filter({ hasText: "Visiting the museum" });
  await expect(row).toContainText("A1 · Museum guide · Questions with wo");
  await page.reload();
  await row.getByRole("button", { name: "Practise again" }).click();
  await page.getByText("Grammar hint").click();
  await expect(page.getByText("Questions with wo", { exact: true })).toBeVisible();
  await page.goto("/");
  await row.getByRole("button", { name: "Remove setup" }).click();
  await expect(row).toHaveCount(0);
});
