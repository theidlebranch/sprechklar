# Vocabulary sync (Anki)

Anki is an optional source of target expressions. Any session can use manual targets, Anki targets or zero targets. Anki owns card scheduling. The app writes chosen mistake cards only after confirmation.

## Manual targets

Open **Words to practise** before starting. Remove individual selections using their chips. During practice the checklist counts submitted matches, including prompted uses. The report distinguishes how each expression was used. The lesson and free-text forms accept three expressions, including any chosen Essential. Words opens an editable open conversation with up to five targets. Selecting a phrase uses its situation as the initial topic. Each line allows up to 100 characters. Leaving the field empty is normal. Saved open setups keep the topic and role. Vocabulary belongs to the individual conversation.

The session freezes each selected label, its normalised token identity and reviewed forms in `recallTargets`. The legacy `targetWords` field identifies the curated focus. The offline lists in `src/lib/recall.ts` cover common examples. Other expressions match literally after normalisation. Verb–object patterns keep the object together and can miss intervening words. A changed article or a supported spelling repair can count as a correction. Unrelated rewrites should leave the target alone.

For finished conversations with learner text and targets, version 2 metrics retain one result per identity. Evidence points to the exact submitted message and, where applicable, the matched form and preceding cue. The ordinary report analysis replaces provisional results with correction-aware results under the same lease. Progress aggregates those results across retained reports. No historical session needs a backfill.

## Connection

- Add-on: AnkiConnect (code `2055492159`). Anki desktop must be open on the same computer.
- Endpoint: Test `http://127.0.0.1:8765` only from local development. See `architecture.md` for connectivity. Requests are `POST` with JSON `{ "action": "...", "version": 6, "params": { ... } }`. Responses are `{ "result": ..., "error": ... }`.
- Only the Next.js server calls it, never the browser. This avoids CORS configuration.
- If an `apiKey` is set in the add-on config, send it as `"key"` in every request body. Put it in `.env.local` as `ANKI_CONNECT_KEY`.
- On macOS, App Nap can pause Anki in the background. The add-on README explains how to disable it. If the app can not reach Anki, show a banner and use the cached due list.

Adapter functions (see `docs/architecture.md`): `ping`, `dueCards`, `allCards`, `addMistakeCard`, `tagNotes`.

## Actions used

| Purpose | Action | Notes |
| --- | --- | --- |
| Is Anki reachable? | `version` | Cache the result for 30 seconds. |
| Deck list for settings | `deckNames` | |
| Due card ids | `findCards` | query `deck:"<deck>" is:due` |
| All card ids of the deck | `findCards` | query `deck:"<deck>"` |
| Card details | `cardsInfo` | Gives `fields`, `deckName`, `note` id, `due`, `interval`. |
| Note details and tags | `notesInfo` | Use for tags and fields when needed. |
| Create the mistake deck | `createDeck` | Once, if missing. |
| Add a mistake card | `addNote` | See "Mistake cards". Set `options.allowDuplicate: false`. |
| Tag notes | `addTags` | For example `used-in-app`. |
| Note types | `modelNames`, `modelFieldNames` | Used by the setup check. |

Verify exact parameter shapes against the add-on README when writing the adapter. Validate every response with Zod before using it.

## Reading cards: field mapping

Anki note types differ. Settings hold a field mapping per deck:

```json
{
  "deck": "German",
  "fields": { "front": "Front", "back": "Back", "plural": "Plural", "level": "Level", "theme": "Theme" }
}
```

- Map the German expression and meaning explicitly. Either card side can hold the German. Preview the mapping and strip HTML and embedded audio markers from forms.
- `level` and `theme` from fields if present, otherwise from tags (`A1`, `A2`, `theme:food`). Missing level or theme is allowed (the schema marks them optional).

## Word forms

The checker and the word matcher need all forms of a word, but cards usually hold only the lemma.

1. At import, for each card without `forms`, produce `forms` once: lemma without article, plural for nouns, and the inflected forms a beginner sees (present tense forms for verbs, comparative for adjectives where relevant).
2. Generation is model-assisted, run by a script (`scripts/generate-forms.ts`), output saved in `data/forms.json`, and reviewed by hand for the first 50 cards. Cache by `lemma`.
3. Runtime never calls a model for forms. Missing forms are logged, the card still works with its lemma only.

## Nicos Weg import (one-time, personal use)

The author's own Nicos Weg vocabulary is already in Anki decks. Nothing from Nicos Weg is stored in this repository. If a file import is ever needed, it goes in `data/` (git-ignored) with `source: "file"`.

## Word detection after a session

For each target word, check the learner's submitted messages:

1. Match reviewed inflections as whole tokens and phrases using normalised learner turns. Support common German phrase patterns such as a conjugated verb and its object. A single shared word is insufficient evidence for a multiword expression.
2. Record **used independently** when a valid form or phrase appears without an immediate cue supplying it. Record **repeated after a prompt** when the partner supplied the same expression immediately before the learner repeated it. A semantic hint alone still allows independent recall.
3. Record **used with a correction** for an attempted use with evidence of a target-related correction in the same turn. Record **not used** when no supported match or attempt exists. Keep turn evidence so a later independent use can be recognised even after a prompted or incorrect attempt.
4. Update usage counters once per target and completed session. Count independent correct use toward recall. Keep prompted use, incorrect use and non-use distinguishable when choosing future targets. These counters remain in Sprechklar.

## Mistake cards (making mistakes stick)

Each saved mistake that is not `pronunciation-guess` becomes one Anki note, so Anki's schedule repeats it.

- Deck: `German Trainer Mistakes` (setting `mistakeDeck`), created on first use.
- Note type: Anki's built-in `Basic`. Use a dedicated note type only if the author later wants one.
- Front: the learner's wrong sentence with the wrong part marked, plus a short prompt such as "Fix this sentence".
  Example front: `ich möchte eine Wasser`
- Back: `better`, then `explanation`, then the lemma.
  Example back: `ich möchte ein Wasser` / `Wasser is neuter: das Wasser, ein Wasser` / `das Wasser`
- Tags: `german-trainer`, `mistake`, `cat:<category>`, `unit:<unit-id>`.
- Deduplicate: use `options.allowDuplicate: false`. Before adding, check `mistakes.ankiNoteId`; store the returned note id after adding. If a card with the same front already exists, add the tag `repeat-mistake` to it instead of adding a duplicate. That is the signal that a mistake keeps coming back.
- Add cards after the learner confirms them on the report page ("Send to Anki"), not silently. A "send all" button is fine.
- A target-related mistake can influence the next session’s suggestions through the single usage update above.

## Missed target words

Words that were targets but never used are shown in the report. A button adds the tag `used-in-app-missed` to their notes. That only tags the notes; it never changes scheduling.

## Failure behaviour

| Situation | Behaviour |
| --- | --- |
| Anki not running | Banner "Anki is not reachable". Use cached due words (with their fetch time). Mistake cards queue in `mistakes` with `ankiNoteId = null` and are sent later. |
| Deck missing | Settings page shows the error and the list of deck names. |
| Field mapping wrong | Setup check lists missing fields; sessions can still start with the cached cards. |
| `addNote` duplicate | Treat as success, add tag `repeat-mistake`. |

## Later: Mochi

Mochi has a REST API (`https://app.mochi.cards/api/`, HTTP Basic auth with the API key as username). If a Mochi adapter is added later, it implements the same adapter interface. Check how due status is exposed before relying on it.

## Local text catalogue

Run the importer from the project root on the host. It needs the project's Node dependencies and Python 3.14 or newer with SQLite and Zstandard support. It works offline and never connects to AnkiConnect. Keep packages and output under the ignored `data/` directory.

For the configured local Mac profile, close Anki first so the SQLite file reflects the latest saved changes. The following command reads only the deck named `DW Nicos Weg A1` from the default User 1 collection in immutable mode.

```sh
node --import tsx scripts/import-vocabulary.ts A1 --local-a1
```

Alternatively download the shared [A1](https://ankiweb.net/shared/info/1228519730), [A2](https://ankiweb.net/shared/info/1761273876) or [B1](https://ankiweb.net/shared/info/492301569) packages into `data/` and run the matching command. Importing the shared A1 file replaces the local A1 catalogue.

```sh
node --import tsx scripts/import-vocabulary.ts A1 data/A1.apkg
node --import tsx scripts/import-vocabulary.ts A2 data/A2.apkg
node --import tsx scripts/import-vocabulary.ts B1 data/B1.apkg
```

The importer reads the collection only, leaving media and review schedules untouched. It reads German from Back for English-front notes, or GermanWord for named vocabulary notes. Translation may contain a German explanation. Separable-verb markers are removed and text after a Back line break becomes notes. It uses LessonTitle or tags as the topic and labels untagged entries General.

Each run validates one record per source note ID and atomically replaces `data/<level>.json` on success. A malformed package, unknown field mapping or missing German label fails the import without replacing the existing file. Repeated labels from distinct notes are retained. Next.js reads these files on the host. They are excluded from hosted builds.

## Words

Essentials groups the 47 expressions by situation. An empty circle invites a first use. Amber, blue and green show use in one, two or at least three conversations. Replay uses browser speech synthesis.

My words combines learner-added entries stored in the profile with forms from retained learner submissions. A matching correction on a turn marked for English fallback supplies a suggested expression. The correction itself never earns a use. Each entry counts distinct conversations containing its complete token sequence. Removing a transcript removes its evidence and derived entries. Explicit additions remain. Adding the same normalised expression updates its spelling and meaning.
