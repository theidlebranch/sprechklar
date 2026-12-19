import { hosted } from "../../server/beta";
import { PageContainer } from "../../components/layout/page-container";
import { usingDatabase } from "../../server/db/client";
import { readModelSettings } from "../../server/settings/model-settings";
import { ModelSettingsForm } from "./model-settings-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings · Sprechklar" };

export default async function SettingsPage() {
  const settings = await usingDatabase(readModelSettings).catch(() => null);

  return (
    <PageContainer className="settings-shell">
      <h1>Settings</h1>
      <section className="settings-card" aria-labelledby="model-heading">
        <h2 id="model-heading">Conversation model</h2>
        {settings
          ? <><p>{hosted() && "Use your own OpenRouter key. Your provider receives conversation text and may charge for usage. You can remove your key here at any time."}</p>
          <ModelSettingsForm beta={hosted()} initialSettings={settings} /></>
          : <p className="practice-error" role="alert">Settings are unavailable. Check the database and run the latest migration.</p>}
      </section>
    </PageContainer>
  );
}
