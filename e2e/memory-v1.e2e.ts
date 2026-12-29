import { expect, test } from "@playwright/test";
import { Client } from "pg";
import { z } from "zod";

const memoryPath = "/memory";
const examples = [
  ["present", "Ich lerne Deutsch.", "Ich lernen Deutsch."],
  ["modals", "Ich kann schwimmen.", "Ich können schwimmen."],
  ["separable", "Ich rufe dich an.", "Ich anrufe dich."],
  ["perfekt", "Ich bin gefahren.", "Ich habe gefahren."],
  ["gender", "Das Buch ist neu.", "Die Buch ist neu."],
  ["accusative", "Ich sehe den Hund.", "Ich sehe der Hund."],
  ["dative", "Ich helfe dir.", "Ich helfe dich."],
  ["pronouns", "Er kennt mich.", "Er kennt mir."],
  ["possessives", "Meine Tasche ist rot.", "Mein Tasche ist rot."],
  ["v2", "Heute arbeite ich.", "Heute ich arbeite."],
  ["questions", "Wo wohnst du?", "Wo du wohnst?"],
  ["negation", "Ich habe kein Auto.", "Ich habe nicht Auto."],
  ["place", "Ich fahre nach Köln.", "Ich fahre zu Köln."],
  ["twoway", "Ich bin im Park.", "Ich bin in den Park."],
  ["time", "Am Montag arbeite ich.", "Im Montag arbeite ich."],
] as const;

test("Memory shows synthetic evidence and links to the submitted turns", async ({ page, request }, testInfo) => {
  test.setTimeout(90000);
  const connectionString = process.env.E2E_DATABASE_URL!;
  const url = new URL(connectionString);
  if (url.hostname !== "127.0.0.1" || url.searchParams.has("host")) throw new Error("Use an isolated loopback database.");
  const db = new Client({ connectionString });
  await db.connect();
  const ids: string[] = [];
  try {
    for (let day = 0; day < 6; day++) {
      const response = await request.post("/api/sessions", { data: {
        unitId: "a1-u01-introductions", scenarioId: "new-colleague",
      } });
      const { id } = z.object({ id: z.string() }).parse(await response.json());
      ids.push(id);
      const lines = examples.flatMap(([skill, correct, wrong], index) => {
        if (index % 4 > day && index !== 0) return [];
        const outcome = index === 0 || index % 5 === 0 ? "correct" :
          (day + index) % 5 === 0 ? "prompted" : index % 3 === 0 || (day + index) % 3 === 0 ? "mistake" : "correct";
        return [{ skill, outcome, correct, text: outcome === "mistake" ? wrong : correct }];
      });
      const turns = [...lines.map(line => line.text), "Ich möchte Sport spielen."].map((text, index) =>
        ({ index, speaker: "learner" as const, text }));
      await db.query("update sessions set ended_at = now() where id = $1", [id]);
      await db.query("insert into session_analytics(session_id, metrics, status) values ($1,$2,'ready')", [id, {version: 1, learnerTurns: turns.length, sentences: turns.length, distinctWords: 36}]);
      await db.query("insert into memory_publications values ($1,'report',0)", [id]);
      for (const { index, text } of turns) {
        await db.query("insert into turns(session_id,idx,speaker,text,sent_text) values ($1,$2,'learner',$3,$3)", [id,index,text]);
        const line = lines[index];
        if (!line) {
          if (day > 3) await db.query("insert into memory_words(session_id,turn_index,quote,correction,correction_key) values ($1,$2,'Sport spielen','Sport treiben','sport')", [id,index]);
          continue;
        }
        const mistake = line.outcome === "mistake";
        await db.query(`insert into memory_observations(session_id,turn_index,skill_id,outcome,quote,normalized,correction,correction_key)
          values ($1,$2,$3,$4,$5,lower($5),$6,$7)`, [id,index,line.skill,line.outcome,text,mistake ? line.correct : null,mistake ? line.skill : null]);
      }
    }

    await page.setViewportSize({ width: 1366, height: 768 });
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
    await page.goto(memoryPath);
    const download = await request.get("/settings/memory/export");
    expect(download.headers()["cache-control"]).toContain("private, no-store");
    const exported = z.object({
      version: z.literal(2), observations: z.array(z.object({ skillId: z.string() })),
      words: z.array(z.object({ quote: z.string() })),
    }).parse(await download.json());
    expect(exported.observations.filter(item => item.skillId === "present")).toHaveLength(6);
    expect(exported.words.map(item => item.quote)).toEqual(["Sport spielen", "Sport spielen"]);
    const rings = page.locator("main section button[data-status]");
    await expect(rings).toHaveCount(18);
    await expect(page.getByText("Your last 10 tries per topic. Tap a ring.")).toBeVisible();
    const present = rings.first();
    await expect(present).toHaveAccessibleName(/Present tense.*A1.*Strong.*6 of 6/);
    await expect(present.locator("[data-result]")).toHaveCount(10);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations === 1).map(a => a.finished));
    });
    const capture = (name: string) => page.screenshot({ caret: "initial", path: testInfo.outputPath(name + ".png") });
    await capture("laptop");
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(768);
    await present.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator("[data-current=true]")).toHaveCount(1);
    await expect(dialog.locator("[data-current=true]")).toHaveCSS("animation-iteration-count", "infinite");
    await expect(dialog.getByRole("link", { name: /Practise/ })).toHaveCount(0);
    await expect(dialog.getByText("1 of 6")).toBeVisible();
    // The top dot is the oldest visible example. Moving clockwise advances in time.
    const open = dialog.getByRole("link", { name: "Open conversation" });
    await expect(open).toHaveAttribute("href", `/session/${ids[0]}/report#turn-0`);
    await page.keyboard.press("ArrowRight");
    await expect(dialog.getByText("2 of 6")).toBeVisible();
    await expect(open).toHaveAttribute("href", `/session/${ids[1]}/report#turn-0`);
    await page.keyboard.press("ArrowLeft");
    await expect(open).toHaveAttribute("href", `/session/${ids[0]}/report#turn-0`);
    await expect(dialog.getByRole("link", { name: /YouTube/ })).toHaveAttribute("href", /youtube.com\/results/);
    await capture("example");
    await open.click();
    const target = page.locator("#transcript li:target");
    await expect(target).toHaveText(/Ich lerne Deutsch/);
    await expect(target).toBeInViewport();
    await expect(target).toHaveCSS("outline-style", "solid");
    await expect(target).toBeFocused();
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await capture("transcript");

    await page.goto(memoryPath);
    await expect.poll(() => present.evaluate(node => node.getAnimations({ subtree: true }).length)).toBe(0);
    await page.evaluate(() => {
      document.addEventListener("animationstart", event => {
        if (event.target instanceof Element && event.target.closest("button[data-status]")) {
          document.body.dataset.replayed = "yes";
        }
      });
    });
    await present.click();
    const remove = async () => {
      await dialog.getByText("This is wrong").click();
      await dialog.getByRole("button", { name: "Remove example" }).click();
    };
    await remove();
    await expect(dialog.getByText("1 of 5")).toBeVisible();
    await expect(present.locator("[data-result=correct]")).toHaveCount(5);
    await page.keyboard.press("Escape");
    await expect(present).toBeFocused();
    await expect(page.locator("body")).not.toHaveAttribute("data-replayed", "yes");
    await page.reload();
    await expect(present.locator("[data-result=correct]")).toHaveCount(5);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await expect(present.locator("[data-result]").first()).toHaveCSS("animation-name", "none");
    const tops = await rings.evaluateAll(nodes => nodes.slice(0,4).map(n => n.getBoundingClientRect().top));
    expect(tops.slice(0,3)).toEqual([tops[0],tops[0],tops[0]]);
    expect(tops[3]).toBeGreaterThan(tops[0]!);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await capture("phone");
    await page.screenshot({ caret: "initial", path: testInfo.outputPath("phone-full.png"), fullPage: true });
    const words = page.getByRole("button", { name: "2 words to make yours" });
    await words.click();
    await expect(dialog.getByText("Sport treiben")).toBeVisible();
    await capture("words");
    await open.click();
    await expect(target).toHaveText(/Sport spielen/);
    await expect(target).toBeFocused();
    await expect(target).toBeInViewport();
    await page.goto(memoryPath);
    await words.click();
    await remove();
    await expect(dialog.getByText("1 of 1")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "1 word to make yours" })).toBeFocused();

    // A skill outside the starter set must still have a reachable ring.
    await db.query(`insert into memory_observations(session_id,turn_index,skill_id,outcome,quote,normalized)
      values ($1,4,'basic-adjectives','correct','Das Buch ist neu.','das buch ist neu')`, [ids.at(-2)]);
    await page.reload();
    await expect(rings).toHaveCount(19);
    const extra = page.getByRole("button", { name: /Describing things with adjectives/ });
    await extra.click();
    await expect(dialog.getByText("Das Buch ist neu.")).toBeVisible();
    await remove();
    await expect(dialog.getByText("No proof for this topic yet.")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(extra).toBeFocused();
  } finally {
    await db.query("delete from sessions where id = any($1::text[])", [ids]);
    await db.end();
  }
});
