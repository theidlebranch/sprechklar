import { hosted } from "../../server/beta";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageContainer } from "../../components/layout/page-container";
import { getActivity } from "../../server/activity";
import { decks, library, readDeck } from "../../server/vocabulary";
import { Browser } from "./browser";
import s from "./vocabulary.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Vocabulary · Sprechklar" };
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
  const items = library(activity?.sessions ?? [], level, deck && deck !== "invalid" ? deck.entries : []);
  return (
    <PageContainer className={s.page}>
      <h1>Vocabulary</h1>
      <p>Explore everyday German and revisit words from your conversations.</p>
      <nav className={s.tabs} aria-label="Vocabulary collections">
        {collections.options.filter(item => !hosted() || !(item in decks)).map(item => (
          <Link key={item} href={{ pathname: "/vocabulary", query: { deck: item } }}
            aria-current={item === level ? "page" : undefined}>{item}</Link>
        ))}
      </nav>
      {!activity && <p role="alert">Your practice history is unavailable. Try reloading this page.</p>}
      <section>
        <div className={s.heading}>
          <h2>{source ? "Nicos Weg · " + source : level === "My words" ? "Words you’ve used" : "Everyday expressions"}</h2>
          {source && <a href={"https://ankiweb.net/shared/info/" + decks[source]}>{deck && deck !== "invalid" && deck.source.startsWith("Local") ? "Alternative deck" : "View on AnkiWeb"} ↗</a>}
        </div>
        {source && !deck ? <p>This deck hasn’t been imported yet. You can still explore Essentials and My words.</p>
          : deck === "invalid" ? <p role="alert">The {source} deck could not be read. Check the imported file.</p>
          : <>
            <p>{deck ? (source === "B1" ? "German definitions" : "English translations") + " · " + (deck.source.startsWith("Local") ? "Local Anki deck" : "AnkiWeb") : level === "My words" ? "Distinct word forms from your saved messages, excluding disputed turns. Different forms count separately." :
              <>Sprechklar’s own selection of {items.length} phrases for everyday situations.{" "}
                <Link href="/glossary#essentials">How we chose them</Link></>}</p>
            <Browser key={level} collection={level} items={items} tracking={!!activity} />
          </>}
      </section>
    </PageContainer>
  );
}
