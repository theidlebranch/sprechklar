import { hosted } from "../../server/beta";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageContainer, PageHeader } from "../../components/layout/page-container";
import { getActivity } from "../../server/activity";
import { decks, library, readDeck, situations } from "../../server/vocabulary";
import { Words } from "./words";
import { Browser } from "./browser";

export const dynamic = "force-dynamic";
export const metadata = { title: "Words · Sprechklar" };
const collections = z.enum(["Essentials", "My words", "A1", "A2", "B1"]);

export default async function Vocabulary({ searchParams }: { searchParams: Promise<{ deck?: string }> }) {
  const parsed = collections.safeParse((await searchParams).deck ?? "Essentials");
  if (!parsed.success) notFound();
  const level = parsed.data;
  const source = level === "Essentials" || level === "My words" ? null : level;
  if (source && hosted()) notFound();
  const [activity, deck] = await Promise.all([
    getActivity(), source ? readDeck(source).catch(() => "invalid" as const) : null,
  ]);
  const items = library(activity?.sessions ?? [], level, deck && deck !== "invalid" ? deck.entries : [], activity?.personalWords);
  const title = source ? "Nicos Weg · " + source : level === "My words" ? "Personal collection" : "Everyday expressions";
  const available = source ? deck && deck !== "invalid" : level === "Essentials" || !!activity;
  return (
    <PageContainer className="vocabulary-page">
      <PageHeader title="Words" />
      <nav className="vocabulary-tabs m-[1rem_0_1.25rem] [border-bottom:var(--card-border)] gap-[clamp(.85rem,_3vw,_2rem)]" aria-label="Word collections">
        {collections.options.filter(item => !hosted() || !(item in decks)).map(item => (
          <Link key={item} href={{ pathname: "/vocabulary", query: { deck: item } }}
            aria-current={item === level ? "page" : undefined}>{item}</Link>
        ))}
      </nav>
      {!activity && <p role="alert">Your practice history is unavailable. Try reloading this page.</p>}
      <section>
        <div className="vocabulary-heading justify-between flex-wrap">
          <h2>{title}{available && <span className="font-normal text-muted tabular-nums"> ({items.length})</span>}</h2>
          {level === "Essentials" && <Link href="/about#essentials">How we chose them</Link>}
          {level === "My words" && <Link href="/about#word-forms">How words count</Link>}
          {source && <a href={"https://ankiweb.net/shared/info/" + decks[source]}>{deck && deck !== "invalid" && deck.source.startsWith("Local") ? "Alternative deck" : "View on AnkiWeb"} ↗</a>}
        </div>
        {source && !deck ? <p>This deck hasn’t been imported yet. You can still explore Essentials and My words.</p>
          : deck === "invalid" ? <p role="alert">The {source} deck could not be read. Check the imported file.</p>
          : !source ? <Words key={level} personal={level === "My words"} items={items} groups={situations} tracking={!!activity} />
          : <Browser key={level} collection={level} items={items} tracking={!!activity} />}
      </section>
    </PageContainer>
  );
}
