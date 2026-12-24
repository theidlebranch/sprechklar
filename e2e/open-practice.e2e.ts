import { expect, test } from "@playwright/test";

test("a level alone starts a conversation and drops the previous level’s grammar", async ({ page }) => {
  await page.goto("/");
  const form = page.getByRole("form", { name: "Create a conversation" });
  await form.getByLabel("Grammar to practise").fill("Asking what’s nearby with es gibt");
  await form.getByRole("button", { name: "B1", exact: true }).click();
  await expect(form.getByLabel("Grammar to practise")).toHaveValue("");
  await form.getByRole("button", { name: "Start conversation" }).click();
  await expect(page.getByRole("heading", { name: "Plans for the weekend" })).toBeVisible();
  await expect(page.getByText("B1", { exact: true })).toBeVisible();
});

test("save, reopen, practise and remove a custom conversation", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const form = page.getByRole("form", { name: "Create a conversation" });
  const topic = "Finding a quiet park";
  await form.getByLabel("Topic", { exact: true }).fill(topic);
  await form.getByLabel("Talking to").fill("Neighbour");
  await form.getByLabel("Grammar to practise").fill("Asking what’s nearby with es gibt");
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
  const form = page.getByRole("form", { name: "Create a conversation" });
  await form.getByLabel("Topic", { exact: true }).fill("At the station");
  await form.getByRole("button", { name: "Start conversation" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Conversation service unavailable.");
  await expect(page.getByRole("link", { name: "Open Settings" })).toBeVisible();
  await expect(form.getByLabel("Topic", { exact: true })).toHaveValue("At the station");
  await expect(form.getByRole("button", { name: "Start conversation" })).toBeEnabled();
});

test("custom partner and grammar survive saving and starting a conversation", async ({ page }) => {
  await page.goto("/");
  const form = page.getByRole("form", { name: "Create a conversation" });
  await form.getByLabel("Topic", { exact: true }).fill("Visiting the museum");
  await form.getByLabel("Talking to").fill("Museum guide");
  await form.getByLabel("Grammar to practise").fill("Questions with wo");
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

test("suggestions stay editable and optional practice survives collapsing", async ({ page }) => {
  await page.goto("/");
  const form = page.getByRole("form", { name: "Create a conversation" });
  await form.getByRole("button", { name: "Ordering a coffee" }).click();
  await form.getByRole("button", { name: "Friend" }).click();
  await expect(form.getByLabel("Topic", { exact: true })).toHaveValue("Ordering a coffee");
  await expect(form.getByLabel("Talking to")).toHaveValue("Friend");
  await form.getByLabel("Talking to").fill("My friend\nAnna");
  await form.getByLabel("Grammar to practise").fill("Polite requests");
  await form.getByLabel("Words to practise").fill("bitte\ndanke");
  await form.locator("summary").click();
  await form.getByRole("button", { name: "A2" }).click();
  await page.route("**/api/sessions", route => route.fulfill({ status: 503, json: { message: "Unavailable" } }));
  const request = page.waitForRequest("**/api/sessions");
  await form.getByRole("button", { name: "Start conversation" }).click();
  expect((await request).postDataJSON()).toMatchObject({
    open: { level: "A2", topic: "Ordering a coffee", customRole: "My friend Anna", customGrammar: "Polite requests" },
    manualTargets: ["bitte", "danke"],
  });
});

test("duplicate vocabulary stays flagged when the optional fields are closed", async ({ page }) => {
  await page.goto("/");
  const form = page.getByRole("form", { name: "Create a conversation" });
  await form.getByLabel("Words to practise").fill("Kaffee\nkaffee");
  await expect(form.getByRole("alert")).toBeVisible();
  await form.locator("summary").click();
  await expect(form.locator("summary")).toContainText("check words");
  await expect(form.getByRole("button", { name: "Start conversation" })).toBeDisabled();
});
