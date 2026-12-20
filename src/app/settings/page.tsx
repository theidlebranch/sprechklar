import { eq } from "drizzle-orm";
import { resolveLearnerId } from "../../server/access";
import { profiles } from "../../server/db/schema";
import { defaultWeeklyGoal, LearnerProfile } from "../../lib/schemas/profile";
import { WeeklySettings } from "./weekly-settings";
import Link from "next/link";
import { hosted } from "../../server/beta";
import { PageContainer } from "../../components/layout/page-container";
import { usingDatabase } from "../../server/db/client";
import { readModelSettings } from "../../server/settings/model-settings";
import { ModelSettingsForm } from "./model-settings-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings · Sprechklar" };

export default async function SettingsPage() {
  const learner = await resolveLearnerId();
  const goal = await usingDatabase(async db => {
    const [row] = await db.select({ profile: profiles.profile }).from(profiles).where(eq(profiles.id, learner));
    return LearnerProfile.pick({ weeklyGoal: true }).parse(row?.profile ?? {}).weeklyGoal ?? defaultWeeklyGoal;
  }).catch(() => null);
  const settings = await usingDatabase(readModelSettings).catch(() => null);

  return (
    <PageContainer className="settings-shell">
      <h1>Settings</h1>
      <Link className="inline-block mt-3" href="/settings/memory">Memory →</Link>
      <section className="settings-card" id="weekly">
        <h2>Weekly goal</h2>
        {goal === null ? <p role="alert">Your weekly goal is unavailable.</p> : <WeeklySettings initial={goal} />}
      </section>
      <section className="settings-card" aria-labelledby="model-heading">
        <h2 id="model-heading">Conversation model</h2>
        {settings
          ? <><p>{hosted() && "Use your own OpenRouter key. OpenRouter receives your conversation text and may charge for usage."}</p>
          {hosted() && <a className="get-key" href="https://openrouter.ai/settings/keys" target="_blank" rel="noreferrer">Create an OpenRouter key ↗</a>}
          <ModelSettingsForm beta={hosted()} initialSettings={settings} /></>
          : <p className="practice-error" role="alert">Settings are unavailable. Check the database and run the latest migration.</p>}
      </section>
    </PageContainer>
  );
}
