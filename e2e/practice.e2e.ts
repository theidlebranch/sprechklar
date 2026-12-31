import { expect, test } from "@playwright/test";
import manifest from "../package.json" with { type: "json" };
import { modelOptions, recommendedModel } from "../src/lib/settings/model-options";
import { createServer } from "node:http";
import { z } from "zod";

let review: ReturnType<typeof Promise.withResolvers<void>> | undefined;
let failReview = false;
let attempt = 0;
let interrupt = false;
let rechecks = 0;
let release: () => void;
const proposal = "Hallo Paul, am Montag bin ich weg. Geht unser Treffen am Dienstag um zehn? Viele Grüße, Lea";
const confirmation = "Dienstag um zehn passt. Viele Grüße, Lea";
const model = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const { stream, messages } = z.object({
    stream: z.boolean(), messages: z.array(z.object({ role: z.string(), content: z.string() })),
  }).parse(JSON.parse(body));
  if (!stream) {
    if (messages[0]?.content.startsWith("Zielprüfung")) {
      const {transcript} = z.object({transcript: z.array(z.object({text: z.string()}))})
        .parse(JSON.parse(messages.at(-1)!.content));
      const text = transcript.at(-1)?.text;
      const achieved = text === "Ich möchtet Kaffee." ? [{ goal: 0, said: text, better: "Ich möchte Kaffee." }]
        : text === "Ich esse gern Kuchen." ? [{ goal: 1, said: text }]
        : text === "Was für Kuchen haben Sie?" ? [{ goal: 2, said: text }]
        : text === "Ein Stück, bitte. Kaffee und Kuchen, danke!" ? [
          { goal: 3, said: "Ein Stück, bitte" }, { goal: 4, said: "Kaffee und Kuchen, danke" },
        ]
        : text === "Tschüss!" ? [{ goal: 5, said: text }]
        // The judge prematurely credits the first email's courtesy closing.
        : text === proposal ? [
          { goal: 0, said: "Hallo Paul" }, { goal: 1, said: "am Montag bin ich weg" },
          { goal: 2, said: "am Dienstag" }, { goal: 3, said: "Geht unser Treffen am Dienstag um zehn" },
          { goal: 5, said: "Viele Grüße" },
        ]
        : text === confirmation ? [{ goal: 4, said: "Dienstag um zehn passt" }, { goal: 5, said: "Viele Grüße" }]
        : [];
      res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ achieved }) } }] }));
      return;
    }
    const input = messages.at(-1)?.content;
    const verb = { turnIndex: 0, said: "gehen", better: "gehe", explanation: "Use gehe with ich." };
    if (messages[0]?.content.startsWith("Recheck one German learner message")) {
      rechecks++;
      const content = JSON.stringify({ correction: verb });
      res.end(JSON.stringify({ choices: [{ message: { content } }] }));
      return;
    }
    const mistakes = input?.includes("Ich gehen.") ? [verb] : input?.includes("Ich möchtet Kaffee.") ? [{
      turnIndex: 0, said: "Ich möchtet Kaffee.", better: "Ich möchte Kaffee.", explanation: "Use möchte with ich.",
    }] : [];
    if (failReview) {
      failReview = false;
      res.end(JSON.stringify({ choices: [{ message: { content: "invalid" } }] }));
      return;
    }
    await review?.promise;
    const content = JSON.stringify({ mistakes: mistakes.map(item => ({ ...item, memory: "present" })),
      observations: [], strength: null, focus: null });
    res.end(JSON.stringify({ choices: [{ message: { content } }] }));
    return;
  }
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  const send = (content: string) => res.write(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
  const text = messages.at(-1)?.content;
  if (text === proposal || text === confirmation) {
    send(text === proposal ? "Ja, Dienstag um zehn passt!" : "Bis Dienstag!");
    res.end("data: [DONE]\n\n");
    return;
  }
  if (text === "Was für Kuchen haben Sie?" || text === "Ein Stück, bitte. Kaffee und Kuchen, danke!") {
    send(text.startsWith("Was") ? "Heute haben wir Apfelkuchen." : "Sehr gern!");
    res.end("data: [DONE]\n\n");
    return;
  }
  if (text === "Tschüss!") {
    send("Tschüss!");
    res.end("data: [DONE]\n\n");
    return;
  }
  if (text === "Ich möchtet Kaffee." || text === "Ich esse gern Kuchen.") {
    send(text === "Ich möchtet Kaffee." ? "Und zum Essen?" : "Sehr gern!");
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
    send("Hallo");
    await new Promise<void>(resolve => { release = resolve; });
    send(" Überraschung Verwaltungsgebäude Schreibtisch Stempel Papier.");
  } else {
    send("Guten Tag!");
  }
  res.end("data: [DONE]\n\n");
});

test.beforeAll(async () => {
  await new Promise<void>(resolve => model.listen(55440, "127.0.0.1", resolve));
});
test.afterAll(() => { release?.(); model.closeAllConnections(); model.close(); });

test("keyboard selection, incremental retry, saved transcript and history", async ({ page }) => {
  attempt = 0;
  await page.goto("/lessons");
  const scenario = page.getByRole("button", { name: /Greetings/ });
  await scenario.press("Enter");
  await expect(page.locator(".library-card").getByText("Meeting a new colleague")).toBeVisible();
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
  await expect(page.locator("main time")).toContainText("Started");
  await page.getByText("Words you used").click();
  await expect(page.locator(".report-context p[lang=de]")).toContainText("hallo");
  await expect(page.getByRole("link", { name: /Explore your vocabulary|All sessions|Jump to transcript|Back to feedback|Choose another conversation/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Feedback" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /I didn’t say that|Edit what I said|Say it more simply/ })).toHaveCount(0);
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
  await expect(page.locator("main").getByText(`Sprechklar v${manifest.version}`, { exact: true })).toBeVisible();
  await expect(page.getByLabel("API key")).toHaveAttribute("type", "password");
  await expect(page.getByLabel("Model ID", { exact: true })).toBeVisible();
  await page.getByLabel("Provider", { exact: true }).click();
  await page.getByRole("option", { name: "OpenRouter" }).click();
  await expect(page.getByLabel("Model ID", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Reasoning", { exact: true })).toHaveCount(0);
  const model = page.getByRole("combobox", { name: "Conversation", exact: true });
  await expect(model).toContainText(recommendedModel.label);
  await model.click();
  await expect(page.getByRole("option")).toHaveCount(modelOptions.conversation.length);
  await page.getByRole("option", { name: modelOptions.conversation[1].label }).click();
  await expect(model).toContainText(modelOptions.conversation[1].label);
  for (const [label, choices] of [["Goal checks", modelOptions.goals], ["Corrections and memory", modelOptions.report]] as const) {
    const field = page.getByRole("combobox", { name: label });
    await expect(field).toContainText(choices[0].label);
    await field.click();
    await expect(page.getByRole("option")).toHaveCount(choices.length);
    await page.getByRole("option").last().click();
    await expect(field).toContainText(choices.at(-1)!.label);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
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
      onstart = () => {};
      onend = () => {};
      onerror: (event: unknown) => void = () => {};
      onresult: (event: unknown) => void = () => {};
      start() {
        if (denied) {
          denied = false;
          this.onerror({ error: "not-allowed" });
          this.onend();
        } else {
          this.onstart();
          this.onresult({ results: [{ isFinal: true, 0: { transcript: "guten tack", confidence: 0.73 } }] });
        }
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
      speak(utterance: { text: string; onstart: (() => void) | null }) {
        sessionStorage.setItem("spoken", utterance.text);
        utterance.onstart?.();
      },
    } });
  });
  await page.goto("/lessons");
  await page.getByRole("button", { name: "Start", exact: true }).first().click();
  const mic = page.getByRole("button", { name: "Start recording" });
  await mic.click();
  await expect(page.getByText(/Allow microphone access to speak/)).toBeVisible();
  const editor = page.getByLabel("Your message");
  await expect(editor).toBeEditable();
  await mic.click();
  await expect(page.getByText("Listening…")).toBeVisible();
  await page.getByRole("button", { name: "Stop recording" }).click();
  await expect(editor).toHaveValue("guten tack");
  await editor.fill("Guten Tag.");
  const sent = page.waitForRequest(request => request.url().endsWith("/turns"));
  await page.getByRole("button", { name: "Send message" }).click();
  expect((await sent).postDataJSON()).toMatchObject({
    text: "Guten Tag.", speaking: { firstTypedAt: expect.any(String),
      takes: [{ text: "guten tack", confidence: 0.73, start: expect.any(String), end: expect.any(String) }] },
  });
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

test("browses A1 chapters and switches the primary scenario", async ({ page }) => {
  await page.goto("/lessons");
  const groups = page.locator(".library-group");
  await expect(groups).toHaveCount(4);
  await expect(groups.locator("button")).toHaveCount(24);
  await groups.nth(2).locator(":scope > summary").click();
  const hotel = groups.nth(2).locator("button").first();
  await hotel.click();
  await expect(page.locator(".library-card")).toContainText("A map over the phone");
});

test("the first class starts with a stranger and the learner can read the scene", async ({ page }) => {
  await page.goto("/lessons");
  await page.getByRole("button", { name: /Greetings/ }).click();
  await page.locator(".library-scenario").filter({ hasText: "First day at a language course" }).getByText("Start").click();
  const situation = page.locator('section[aria-label="Your situation"]');
  await expect(situation.getByRole("heading", { name: "Situation" })).toBeVisible();
  await expect(situation).toContainText("offers you the seat");
  await expect(page.locator('section[aria-label="Your situation"] + ul[aria-label="People in this conversation"]')).toBeVisible();
  await expect(page.getByLabel("Practice guide").getByLabel("Your situation")).toHaveCount(0);
  await expect(page.getByLabel("People in this conversation")).not.toContainText("Alex");
  await expect(page.getByLabel("People in this conversation")).not.toContainText("another student at a German course");
  await expect(page.getByText("Give your name and ask theirs")).toBeVisible();
});

test("live goals survive refresh and the partner finishes the order", async ({ page }) => {
  await page.goto("/lessons");
  const food = page.getByRole("button", { name: /Food & hosting/ });
  await page.locator(".library-group summary").nth(1).click();
  await food.click();
  await page.locator(".library-scenario").filter({ hasText: "Coffee and cake" }).getByText("Start").click();
  const field = page.getByLabel("Your message");
  await expect(page.getByLabel("Your situation")).toContainText("Frau Sommer");
  const response = await page.reload();
  expect(response?.ok()).toBe(true);
  expect(await response!.text()).not.toContain("Offer apple cake when asked");
  await expect(page.getByText("Attempt 1 · 0 of 6 goals")).toBeVisible();
  await expect(page.getByRole("button", { name: "Collapse sidebar" })).toBeVisible();
  await expect(page).toHaveTitle(await page.locator("h1").innerText());
  await expect(page.getByRole("img", { name: "Open", exact: true })).toHaveCount(6);
  await expect(page.getByText("Say goodbye", { exact: true })).toBeVisible();
  await field.fill("Ich möchtet Kaffee.");
  await field.press("Enter");
  await expect(page.getByText("Attempt 1 · 1 of 6 goals")).toBeVisible();
  await expect(page.getByLabel("Your situation")).toBeHidden();
  await page.getByText("Show situation").click();
  await expect(page.getByLabel("Your situation")).toBeVisible();
  await page.getByText("Hide situation").click();
  await page.reload();
  await expect(page.getByRole("img", { name: "Reached with a correction" })).toHaveCount(1);
  await expect(page.getByText("With a correction")).toBeVisible();
  const guide = page.getByLabel("Practice guide");
  await guide.locator("details summary").first().click();
  await expect(guide.getByText("„Ich möchtet Kaffee.“")).toBeVisible();
  await field.fill("Ich esse gern Kuchen.");
  await field.press("Enter");
  await expect(page.getByText("Attempt 1 · 2 of 6 goals")).toBeVisible();
  await page.emulateMedia({ colorScheme: "dark" });
  const clean = guide.locator("li[data-done=true][data-corrected=false]").first();
  const corrected = guide.locator("li[data-corrected=true]").first();
  for (const [goal, color] of [[clean, "rgb(104, 214, 187)"], [corrected, "rgb(255, 178, 109)"]] as const) {
    await expect(goal).toHaveCSS("color", color);
    await expect(goal.locator("svg")).toHaveCSS("color", color);
  }
  await expect(guide.locator("li[data-done=false]").first()).toHaveCSS("color",
    await guide.locator(".practice-room-goals").evaluate(list => getComputedStyle(list).color));
  await page.emulateMedia({ colorScheme: null });
  await field.fill("Was für Kuchen haben Sie?");
  await field.press("Enter");
  await expect(page.getByText("Attempt 1 · 3 of 6 goals")).toBeVisible();
  await field.fill("Ein Stück, bitte. Kaffee und Kuchen, danke!");
  await field.press("Enter");
  await expect(page.getByText("Attempt 1 · 5 of 6 goals")).toBeVisible();
  await expect(field).toBeVisible();
  review = Promise.withResolvers<void>();
  await field.fill("Tschüss!");
  await field.press("Enter");
  await expect(page.getByRole("img", { name: "Reached" })).toHaveCount(6);
  await expect(page.getByRole("img", { name: "Reached", exact: true })).toHaveCount(5);
  await expect(field).toHaveCount(0);
  await expect(page.getByText("Session complete")).toBeVisible();
  await expect(page.getByText("Preparing your report…")).toBeVisible();
  const conversation = page.url();
  await page.getByRole("link", { name: /View report/ }).click();
  await expect(page.getByRole("heading", { name: "Session report" })).toBeVisible();
  await expect(page.getByText(/goals reached/)).toBeVisible();
  await expect(page.locator("#turn-0 mark")).toHaveText("Ich möchtet Kaffee.");
  await page.evaluate(() => { Reflect.deleteProperty(Window.prototype,"speechSynthesis"); Reflect.deleteProperty(window,"speechSynthesis"); });
  await page.getByRole("button", { name:"Play reply", exact:true }).click();
  await expect(page.getByText("Playback isn’t available in this browser.")).toBeVisible();
  await expect(page.locator("#turn-0")).toContainText("Ich möchte Kaffee.");
  await expect(page.locator("#turn-1 mark")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Corrections" })).toHaveCount(0);
  await expect(page.getByText("Reviewing conversation…")).toBeVisible();
  review?.resolve();
  await expect(page.getByText("Review complete")).toBeVisible({timeout:10000});
  await expect(page.locator("#turn-0")).toContainText("Use möchte with ich.");
  await expect(page.getByText("Try instead", { exact: true })).toHaveCount(1);
  await page.locator(".report-card").getByRole("button", { name: "This correction is wrong" }).click();
  await expect(page.locator("#turn-0 mark")).toHaveCount(0);
  await expect(page.getByText("With a correction")).toHaveCount(0);
  await page.goto(conversation);
  await expect(page.getByText("Attempt 1 · 6 of 6 goals")).toBeVisible();
  await expect(page.getByRole("link", { name: /View report/ })).toHaveAttribute("href", new URL(conversation).pathname + "/report");
  await page.goto("/lessons");
  await page.locator(".library-group summary").nth(1).click();
  await food.click();
  await expect(food).toContainText("1/4");
  const picker = page.locator(".library-card");
  await expect(picker.getByText("Not practised yet")).toHaveCount(3);
  await picker.locator(".library-scenario").filter({ hasText: "1×" }).getByText("Start").click();
  await expect(page.getByText("Attempt 2 · 0 of 6 goals")).toBeVisible();
  await expect(page.getByText("Choose a size")).toBeVisible();
});

test("manual recall links a custom conversation to its report, progress and an editable retry", async ({ page }) => {
  attempt = 1;
  await page.goto("/");
  const form = page.getByRole("form", { name: "Create a conversation" });
  await form.getByLabel("Topic", { exact: true }).fill("At the bookshop");
  await form.getByLabel("Words to practise").fill("das Buch\nbezahlen\nlesen");
  await form.getByLabel("Words to practise").fill("das Buch\nbezahlen");
  await form.getByRole("button", { name: "Start conversation" }).click();
  const field = page.getByRole("textbox", { name: "Your message" });
  await field.fill("Ich suche zwei Bücher.");
  await field.press("Enter");
  await expect(page.locator(".transcript li")).toHaveCount(2);
  await expect(page.getByText("Words to practise · 1 of 2")).toBeVisible();
  await page.getByText("End session").click();
  await expect(page.locator("#turn-0")).toContainText("Ich suche zwei Bücher.");
  await expect(page.locator("#recall")).toHaveCount(0);
  await page.goto("/progress");
  await expect(page.getByRole("button", { name: /^(Overview|History)$/ })).toHaveCount(0);
  await page.getByRole("link", { name: /Practise this/ }).click();
  await expect(page.locator("#draft").getByLabel("German words or phrases")).toHaveValue("bezahlen");
  await page.getByRole("button", { name: "Start conversation", exact: true }).click();
  await expect(page.getByRole("heading", { name: "At the bookshop" })).toBeVisible();
});

test("rechecks corrections without changing messages and erases the transcript before deleting activity", async ({ page }) => {
  attempt = 1;
  rechecks = 0;
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const form = page.getByRole("form", { name: "Create a conversation" });
  await form.getByLabel("Topic", { exact: true }).fill("A walk in the park");
  await form.getByLabel("Words to practise").fill("gehen");
  await form.getByRole("button", { name: "Start conversation" }).click();
  const field = page.getByLabel("Your message");
  await field.fill("Ich gehen.");
  await field.press("Enter");
  await expect(page.locator(".transcript li")).toHaveCount(2);
  failReview = true;
  await page.getByText("End session").click();
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await expect(page.getByText("Review failed")).toBeVisible({timeout:10000});
  await click("Retry");
  const turn = page.locator("#turn-0");
  await expect(turn.locator("mark")).toHaveText("gehen");
  const report = new URL(page.url()).pathname;
  await page.goto("/settings/memory");
  await expect(page.getByRole("link",{name:"Export learning memory"})).toBeVisible();
  await page.getByRole("button", { name: /Present tense/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading")).toHaveText("Present tense endings");
  await expect(dialog.getByRole("link", { name: "Practise this topic" })).toHaveCount(0);
  await expect(dialog.locator("del")).toHaveText("gehen");
  await expect(dialog.getByRole("link", { name: "Open conversation" })).toHaveAttribute("href", report + "#turn-0");
  await click("Forget this skill");
  await click("Confirm deletion");
  await expect(dialog).toContainText("No proof for this topic yet.");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page.goto(report);
  await page.locator(".report-card").getByText("This correction is wrong").click();
  await page.getByText("Review feedback in transcript").click();
  await expect(turn.locator("mark")).toHaveCount(0);
  expect(rechecks).toBe(0);
  await click("Recheck correction");
  await expect(turn).toContainText("Review this suggestion");
  await page.reload();
  await turn.getByRole("button", { name: "Dismiss suggestion", exact: true }).click();
  await expect(turn).toContainText("Correction dismissed");
  await expect(turn).toContainText("Ich gehen.");
  await expect(page.locator("dd")).toHaveText(["—", "1", "2", "1/1"]);
  expect(rechecks).toBe(1);
  await click("Recheck correction");
  await expect(turn).toContainText("Review this suggestion");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await click("Accept suggestion");
  await expect(turn.locator("mark")).toHaveText("gehen");
  await click("Delete transcript, keep activity");
  await click("Cancel");
  await click("Delete transcript, keep activity");
  await click("Confirm transcript deletion");
  await expect(page.getByRole("heading", { name: "Transcript deleted" })).toBeVisible();
  await expect(page.locator("dd")).toHaveText(["—", "1", "2", "—"]);
  await expect(page.locator("#transcript")).toHaveCount(0);
  await expect(page.getByText("Retry analysis")).toHaveCount(0);
  await page.goto("/history");
  const entry = page.locator(`a[href="${report}"]`);
  await expect(entry.locator("..")).toContainText("Transcript deleted");
  await entry.click();
  await click("Delete session");
  await click("Confirm session deletion");
  await expect(page).toHaveURL(/\/history$/);
  await expect(entry).toHaveCount(0);
  expect(rechecks).toBe(2);
});

test("a signed A1 proposal stays open until the learner confirms the meeting", async ({ page }) => {
  await page.goto("/lessons");
  await page.getByRole("button", { name: /Office & technology/ }).click();
  await page.locator(".library-scenario").filter({ hasText: "A meeting by email" }).getByText("Start").click();
  await expect(page.getByText("Sign off politely", { exact: true })).toBeVisible();
  const field = page.getByLabel("Your message");
  await field.fill(proposal);
  await field.press("Enter");
  await expect(page.getByText("Attempt 1 · 4 of 6 goals")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Ja, Dienstag um zehn passt!", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Open", exact: true })).toHaveCount(2);
  await field.fill(confirmation);
  await field.press("Enter");
  await expect(page.getByText("Session complete")).toBeVisible();
  await page.getByRole("link", { name: /View report/ }).click();
  await expect(page.getByText("6 of 6 goals reached")).toBeVisible();
  await expect(page.locator("#turn-0")).toContainText(proposal);
});
