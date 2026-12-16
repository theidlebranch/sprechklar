import { expect, test } from "@playwright/test";
import { createServer } from "node:http";
import { z } from "zod";

let attempt = 0;
let interrupt = false;
let release: () => void;
const model = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const { stream, messages } = z.object({
    stream: z.boolean(), messages: z.array(z.object({ role: z.string(), content: z.string() })),
  }).parse(JSON.parse(body));
  if (!stream) {
    const mistakes = messages.at(-1)?.content.includes("Ich möchtet Tee.") ? [{
      turnIndex: 0, said: "Ich möchtet Tee.", better: "Ich möchte Tee.", explanation: "Use möchte with ich.",
    }] : [];
    const content = JSON.stringify({ mistakes, strength: null, focus: null });
    res.end(JSON.stringify({ choices: [{ message: { content } }] }));
    return;
  }
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  const send = (content: string) => res.write(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
  // Mirror the previous assistant format, as some compatible models do.
  if (messages.some(m => m.role === "assistant" && !m.content.startsWith('{"reply":'))) {
    send("Guten Tag!");
    res.end("data: [DONE]\n\n");
    return;
  }
  const text = messages.at(-1)?.content;
  if (text === "Ich möchtet Tee." || text === "Ich esse gern Kuchen.") {
    const goal = text === "Ich möchtet Tee." ? 0 : 1;
    send(JSON.stringify({ reply: goal ? "Danke, tschüss!" : "Und zum Essen?", achieved: [{ goal, said: text, better: goal ? undefined : "Ich möchte Tee." }] }));
    res.end("data: [DONE]\n\n");
    return;
  }
  if (interrupt) {
    interrupt = false;
    send("Partial");
    res.end();
    return;
  }
  if (++attempt === 1) {
    send('{"reply":"Hallo');
    await new Promise<void>(resolve => { release = resolve; });
    send(' Überraschung Verwaltungsgebäude Schreibtisch Stempel Papier.","achieved":[]}');
  } else {
    send(JSON.stringify({ reply: "Guten Tag!", achieved: [] }));
  }
  res.end("data: [DONE]\n\n");
});

test.beforeAll(async () => {
  await new Promise<void>(resolve => model.listen(55440, "127.0.0.1", resolve));
});
test.afterAll(() => { release?.(); model.closeAllConnections(); model.close(); });

test("keyboard selection, incremental retry, saved transcript and history", async ({ page }) => {
  attempt = 0;
  await page.goto("/");
  const scenario = page.getByRole("region", { name: "Explore lessons" }).locator(".select-trigger").first();
  await scenario.click();
  await expect(page.getByRole("option", { name: /Meeting a new colleague/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(scenario).toBeFocused();
  await page.getByRole("button", { name: "Start", exact: true }).first().click();
  const field = page.getByRole("textbox", { name: "Your message" });
  await field.fill("Hallo!");
  await field.press("Shift+Enter");
  await expect(field).toHaveValue("Hallo!\n");
  await field.press("Enter");
  await expect(page.getByText("Hallo", { exact: true })).toBeVisible();
  await expect(page.getByText("Drafting…")).toBeVisible();
  release();
  await expect(page.getByText("Guten Tag!")).toBeVisible();
  await expect(field).toBeEnabled();
  expect(attempt).toBe(2);
  await field.fill("Wie geht es dir?");
  await field.press("Enter");
  await expect(page.locator(".transcript li")).toHaveCount(4);
  await expect(field).toBeEnabled();
  await page.reload();
  await expect(page.locator(".transcript li")).toHaveCount(4);
  await page.getByText("End session").click();
  await expect(page.getByRole("heading", { name: "Session report" })).toBeVisible();
  await page.getByText("Practice goal and words you used").click();
  await expect(page.getByRole("link", { name: /Explore your vocabulary/ })).toBeVisible();
  await page.getByText("History", { exact: true }).click();
  await page.locator(".history a").first().click();
  await expect(page.getByText("Guten Tag!")).toHaveCount(2);
});

test("mobile dark mode and grouped settings", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ colorScheme: "dark" });
  for (const path of ["/", "/settings", "/history"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
  await page.goto("/settings");
  await expect(page.getByLabel("API key")).toHaveAttribute("type", "password");
  await expect(page.getByLabel("Model ID")).toBeVisible();
});

test("denied mic, edited recognition, interrupted provider and saved-only playback", async ({ page }) => {
  attempt = 0;
  interrupt = true;
  await page.setViewportSize({ width: 375, height: 750 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() => {
    let denied = true;
    class Recognition {
      processLocally = true;
      static async available() { return "available"; }
      onend = () => {};
      onerror: (event: unknown) => void = () => {};
      onresult: (event: unknown) => void = () => {};
      start() {
        if (denied) {
          denied = false;
          this.onerror({ error: "not-allowed" });
          this.onend();
        } else this.onresult({ results: [{ isFinal: true, 0: { transcript: "guten tack" } }] });
      }
      stop() { this.onend(); }
      abort() {}
    }
    Object.defineProperty(window, "SpeechRecognition", { value: Recognition });
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      value: class { constructor(public text: string) {} },
    });
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices: () => [{ localService: true, lang: "de-DE" }],
      cancel() {},
      speak({ text }: { text: string }) { sessionStorage.setItem("spoken", text); },
    } });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Start", exact: true }).first().click();
  const mic = page.getByRole("button", { name: "Start recording" });
  await mic.click();
  await expect(page.getByText(/permission was denied/)).toBeVisible();
  const editor = page.getByLabel("Your message");
  await expect(editor).toBeEditable();
  await mic.click();
  await page.getByRole("button", { name: "Stop recording" }).click();
  await expect(editor).toHaveValue("guten tack");
  await editor.fill("Guten Tag.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Retry reply")).toBeVisible();
  await expect(page.getByText("Partial")).toHaveCount(0);
  await page.getByText("Retry reply").click();
  await expect(page.getByText("Hallo", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("spoken"))).toBeNull();
  release();
  await expect(page.getByText("Guten Tag!", { exact: true })).toBeVisible();
  await expect(editor).toBeEditable();
  expect(await page.evaluate(() => sessionStorage.getItem("spoken"))).toBe("Guten Tag!");
  await expect(page.locator(".transcript li")).toHaveCount(2);
  await page.getByText("End session").click();
  await expect(page.getByRole("heading", { name: "Session report" })).toBeVisible();
  await expect(page.locator("#turn-0")).toContainText("Guten Tag.");
  await expect(page.getByText("Original recognition")).toHaveCount(0);
  await expect(page.getByText("guten tack")).toHaveCount(0);
});

test("browses A1 chapters and previews the selected task", async ({ page }) => {
  await page.goto("/");
  const groups = page.locator(".chapter-group");
  await expect(groups).toHaveCount(4);
  await expect(groups.locator(".lesson-picker")).toHaveCount(24);
  await groups.nth(2).locator(":scope > summary").click();
  const hotel = groups.nth(2).locator(".lesson-picker").first();
  await expect(hotel).toContainText("zwischen");
  await hotel.locator(".select-trigger").click();
  await page.getByRole("option", { name: "A map over the phone" }).click();
  await expect(hotel).toContainText("vor and neben");
});

test("live goals survive refresh and the partner finishes the order", async ({ page }) => {
  await page.goto("/");
  const food = page.locator(".lesson-picker").filter({ has: page.getByText(/Order with möchte/) });
  await food.locator("xpath=ancestor::details").evaluate(group => group.setAttribute("open", ""));
  await food.getByRole("button", { name: "Start", exact: true }).click();
  const field = page.getByLabel("Your message");
  await expect(page.getByText("Round 1 · 0 of 2 goals")).toBeVisible();
  await field.fill("Ich möchtet Tee.");
  await field.press("Enter");
  await expect(page.getByText("Round 1 · 1 of 2 goals")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("img", { name: "Reached with a correction" })).toHaveCount(1);
  await expect(page.getByText("With a correction")).toBeVisible();
  await field.fill("Ich esse gern Kuchen.");
  await field.press("Enter");
  await expect(page.getByText("Danke, tschüss!")).toBeVisible();
  await expect(page.getByRole("img", { name: "Reached" })).toHaveCount(2);
  await expect(page.getByRole("img", { name: "Reached", exact: true })).toHaveCount(1);
  await expect(field).toHaveCount(0);
  await page.getByRole("link", { name: /View report/ }).click();
  await expect(page.getByRole("heading", { name: "Session report" })).toBeVisible();
  await page.getByText("Practice goal and words you used").click();
  await expect(page.getByText("Round 1 · 2 of 2 goals reached")).toBeVisible();
  await expect(page.locator("#turn-0 mark")).toHaveText("Ich möchtet Tee.");
  await expect(page.locator("#turn-0")).toContainText("Ich möchte Tee.");
  await expect(page.locator("#turn-1 mark")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Corrections" })).toHaveCount(0);
  await expect(page.getByText("Preparing feedback…")).toHaveCount(0);
  await expect(page.locator("#turn-0")).toContainText("Use möchte with ich.");
  await expect(page.getByText("Try instead", { exact: true })).toHaveCount(1);
  await page.goto("/");
  await food.locator("xpath=ancestor::details").evaluate(group => group.setAttribute("open", ""));
  await expect(food).toContainText("1 of 4 practised");
  await expect(food.locator(".select-trigger")).toContainText("1×");
  await food.locator(".select-trigger").click();
  await expect(page.getByRole("option").filter({ hasText: "New" })).toHaveCount(3);
  await page.keyboard.press("Escape");
  await food.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByText("Round 2 · 0 of 3 goals")).toBeVisible();
  await expect(page.getByText("Choose a size")).toBeVisible();
});

test("manual recall links a custom conversation to its report, progress and an editable retry", async ({ page }) => {
  attempt = 1;
  await page.goto("/");
  await page.getByText("Create a conversation", { exact: true }).click();
  const form = page.getByRole("form", { name: "Create a conversation" });
  await form.getByLabel("Topic (optional)").fill("At the bookshop");
  await form.getByText("Vocabulary (optional)").click();
  await form.getByLabel("German words or phrases").fill("das Buch\nbezahlen");
  await form.getByRole("button", { name: "Start conversation" }).click();
  const field = page.getByRole("textbox", { name: "Your message" });
  await field.fill("Ich suche zwei Bücher.");
  await field.press("Enter");
  await expect(page.locator(".transcript li")).toHaveCount(2);
  await page.getByText("End session").click();
  const recall = page.locator("#recall").locator("..");
  await expect(recall).toContainText("Used independently");
  await expect(recall).toContainText("Not used");
  await expect(recall).toContainText("Ich suche zwei Bücher.");
  await page.goto("/progress");
  await expect(recall.getByRole("link", { name: /das Buch/ })).toHaveCount(1);
  await page.getByRole("link", { name: /Practise this/ }).click();
  await expect(page.locator("#draft").getByLabel("German words or phrases")).toHaveValue("bezahlen");
  await page.getByRole("button", { name: "Start conversation", exact: true }).click();
  await expect(page.getByRole("heading", { name: "At the bookshop" })).toBeVisible();
});
