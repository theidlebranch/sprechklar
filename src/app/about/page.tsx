import Link from "next/link";
import { PageContainer, PageHeader } from "../../components/layout/page-container";
import { essentials } from "../../lib/essentials";

export const metadata = { title: "About · Sprechklar" };

export default function About() {
  return (
    <PageContainer className="about-page">
      <PageHeader title="About Sprechklar" />
      <p>Practise German at your level, then revisit the words and expressions you used.</p>
      <section className="rounded-card bg-surface p-6 [border:var(--card-border)]">
        <h2>How we count your practice</h2>
        <dl>
          <div id="completed-conversation">
            <dt>Conversations</dt>
            <dd>Finish a conversation with at least one reply to count it. We use the finish date in Berlin time.</dd>
          </div>
          <div id="minutes-elapsed">
            <dt>Minutes elapsed</dt>
            <dd>Time from start to finish includes thinking, listening, typing and waiting for replies.</dd>
          </div>
          <div id="retained-transcripts">
            <dt>Saved replies</dt>
            <dd>Word and phrase counts use only your saved replies. Deleting a transcript keeps the conversation and minutes in your totals. Deleting the session removes both.</dd>
          </div>
        </dl>
      </section>
      <section className="rounded-card bg-surface p-6 [border:var(--card-border)]">
        <h2>Vocabulary</h2>
        <dl>
          <div id="word-forms">
            <dt>Distinct word forms</dt>
            <dd>We count each spelling once, ignoring capitals and punctuation. <i lang="de">Ich gehe. Ich ging.</i> contains three forms, <i lang="de">ich</i>, <i lang="de">gehe</i> and <i lang="de">ging</i>. A form counts as reused when it appears in a second conversation.</dd>
            <dd><Link href="/vocabulary?deck=My%20words">See my words →</Link></dd>
          </div>
          <div id="essentials">
            <dt>Essentials</dt>
            <dd>We chose {essentials.length} short phrases you can use in many situations. For example, <i lang="de">Ich möchte …</i> works for ordering a meal, buying a ticket or making an appointment.</dd>
            <dd><Link href="/vocabulary">Explore Essentials →</Link></dd>
          </div>
          <div id="essentials-used">
            <dt>Essentials used</dt>
            <dd>Each different phrase adds one to your total when its words appear together in order in one sentence. Repeating it in another conversation increases its frequency. Prompted and corrected uses count too. “Without a cue” means you used the phrase at least once without an immediate prompt or a correction changing it.</dd>
          </div>
        </dl>
      </section>
      <section className="rounded-card bg-surface p-6 [border:var(--card-border)]" id="reuse-and-recall">
        <h2>Vocabulary recall</h2>
        <dl>
          <div>
            <dt>Used independently</dt>
            <dd>You used a chosen word or phrase without your partner saying it in the previous turn or a saved correction changing it. We can’t tell whether you looked at a hint.</dd>
          </div>
          <div>
            <dt>Repeated after a prompt</dt>
            <dd>Your partner used the expression just before you did.</dd>
          </div>
          <div>
            <dt>Used with a correction</dt>
            <dd>A suggested correction changed your attempt.</dd>
          </div>
          <div>
            <dt>Not used</dt>
            <dd>We couldn’t match the expression. You may have used a different form or had no chance to say it.</dd>
          </div>
        </dl>
      </section>
    </PageContainer>
  );
}
