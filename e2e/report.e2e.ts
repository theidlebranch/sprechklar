import { expect, test } from "@playwright/test";
import { Client } from "pg";
import { z } from "zod";

test("report uses retained earlier evidence, keeps dictation private and remembers the view", async ({page}) => {
  const db = new Client({connectionString: process.env.E2E_DATABASE_URL});
  await db.connect();
  const ids: string[] = [];
  const privateText = "UNSUBMITTED_RECOGNITION";
  try {
    const category = await db.query("insert into learning_categories(name,description) values ('Report fixture','Test') returning id");
    const pattern = await db.query("insert into learning_patterns(category_id,title,description) values ($1,'Present tense fixture','Test') returning id", [category.rows[0].id]);
    for (const [i, outcome] of ["independent","mistake","independent"].entries()) {
      const session = await page.request.post("/api/sessions", {data:{open:{level:"A1", topic:"My day"}}});
      const {id} = z.object({id:z.uuid()}).parse(await session.json());
      ids.push(id);
      const said = i === 1 ? "Ich gehen" : "Ich gehe";
      await db.query("insert into turns(session_id,idx,speaker,text) values ($1,0,'learner',$2)", [id, said + " nach hause"]);
      if (i) await db.query("update turns set input_mode='mixed',raw_stt_text=$2,edit_distance=7,response_latency_ms=420,speaking_ms=$3,hint_tier_used=1 where session_id=$1", [id,privateText,1000*i]);
      await db.query("update sessions set ended_at=now() where id=$1",[id]);
      await db.query("insert into session_analytics(session_id,status,metrics,analysis) values ($1,'ready',$2,$3)",
        [id,{version:1, learnerTurns:1, distinctWords:4, sentences:1},{strength:null,focus:null,mistakes:[
          {turnIndex:0,said:"hause",better:"Hause",explanation:"Capitalise nouns.",writingOnly:true},
        ]}]);
      await db.query("insert into learning_observations(session_id,turn_index,pattern_id,outcome,evidence) values ($1,0,$2,$3,$4)",[id,pattern.rows[0].id,outcome,said]);
    }
    const report = (i:number) => "/session/" + ids[i] + "/report";
    await page.goto(report(0));
    await expect(page.getByText(/after an earlier correction/)).toHaveCount(0);
    await expect(page.getByRole("radio",{name:"Simple"})).toBeChecked();
    const response = await page.goto(report(2));
    expect(await response?.text()).not.toContain(privateText);
    await expect(page.getByText(/after an earlier correction/)).toBeVisible();
    await expect(page.locator("#transcript")).not.toHaveAttribute("open","");
    await expect(page.getByText("Focus next time")).toHaveCount(0);
    await expect(page.locator("#turn-0 mark")).toHaveCount(0);
    await page.getByText(/Writing polish/).click();
    await expect(page.locator(".report-card").getByText("Capitalise nouns.")).toBeVisible();
    const saved = page.waitForResponse(r => r.request().method()==="POST" && r.url().endsWith("/report"));
    await page.getByRole("radio",{name:"Nerd"}).check();
    await saved;
    await page.reload();
    await expect(page.getByRole("radio",{name:"Nerd"})).toBeChecked();
    await expect(page.locator("#turn-0 mark")).toHaveText("hause");
    await expect(page.getByRole("table")).toContainText("mixed");
    await expect(page.getByRole("table")).toContainText("420");
    await expect(page.getByText("Recent sessions")).toBeVisible();
    const labels = page.getByText("Now", {exact:true});
    await expect(labels).toHaveCount(3);
    const tops = await labels.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().top));
    expect(new Set(tops).size).toBe(1);
    await page.setViewportSize({width:360,height:740});
    expect(await labels.evaluateAll(nodes => nodes.every(n => n.getClientRects().length === 1))).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await page.goto(report(0)+"#turn-0");
    await expect(page.locator("#turn-0")).toBeInViewport();
    await expect(page.getByRole("table").locator("td").nth(1)).toHaveText("—");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await db.query("delete from sessions where id=$1",[ids[1]]);
    await page.goto(report(2));
    await expect(page.getByText(/after an earlier correction/)).toHaveCount(0);
    await page.getByRole("button",{name:"Practise again"}).click();
    await expect(page.getByRole("heading",{name:"My day"})).toBeVisible();
    ids.push(new URL(page.url()).pathname.split("/").at(-1)!);
  } finally {
    await db.query("update profiles set profile=profile-'reportMode' where id in (select learner_id from sessions where id=any($1))",[ids]);
    await db.query("delete from sessions where id=any($1)",[ids]);
    await db.query("delete from learning_patterns where title='Present tense fixture'");
    await db.query("delete from learning_categories where name='Report fixture'");
    await db.end();
  }
});
