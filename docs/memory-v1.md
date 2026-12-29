# Memory v1

Memory is the standard board at /memory. The fixed catalogue and scoring functions live in [src/lib/memory-v1](../src/lib/memory-v1). [Phase 5](#phase-5--standard-memory) explains the switch from patterns and the rollout limits.

## Skill catalogue

[skills.ts](../src/lib/memory-v1/skills.ts) maps 72 A1–B1 checklist topics to 62 permanent IDs. The 18 original IDs remain valid. Every skill has a title, search words, a group and the lowest level among its topics. A title can change without changing the ID. The exported `SkillId` type and validator use the same list.

| Group | Skills |
| --- | ---: |
| Verbs | 17 |
| Cases and articles | 17 |
| Word order and sentences | 21 |
| Prepositions | 7 |

A broad topic can teach several different skills. For example, A2-23 covers time expressions, preposition choice and selecting the case after a fixed preposition. An individual error belongs to the narrowest applicable skill. In *mit den Bus*, the preposition is correct and the article needs to change. This tests `preposition-case`. The verb in *Kannst du mich helfen?* calls for *mir*, which tests `dative`.

The complete mapping is checked against the curriculum in [skills.test.ts](../src/lib/memory-v1/skills.test.ts). How all these skills will fit on one screen remains open.

## Scores and evidence

[scoring.ts](../src/lib/memory-v1/scoring.ts) accepts already validated observations. `buildMemory` groups them by fixed skill ID and returns rows with evidence plus up to three focus rows. `summarise` handles a single skill.

1. Collapse duplicates by session, turn, skill and normalized quote. Compare lowercase NFC text while retaining umlauts, ß and numbers. Treat punctuation as separators. Keep the last supplied record with its exact quote.
2. Keep the full deduplicated evidence list newest first. Use the conversation date, then turn number.
3. For the score, skip prompted uses and take the latest ten attempts with at most three per conversation. Count conversations in that window only.
4. For the ring, include prompted uses and apply the same limits separately. Display the selected dots oldest first. A prompted use can take a dot while an older unassisted use still contributes to the score.

| Status | Rule, evaluated in order |
| --- | --- |
| Not enough yet | Fewer than four scored attempts or fewer than two conversations |
| Needs work | Below 50% correct |
| Strong | At least 85% correct across at least three conversations |
| Getting there | All other eligible scores |

A trend needs ten scored attempts. Show an upward or downward trend when the newer five have at least two more or two fewer successes than the older five. Rank Needs work skills by number of mistakes in the scored window, then by latest evidence. All results are computed on read.

## Phase 2 — extracting and checking report evidence

The [report runner](../src/server/conversation/memory-report.ts) uses the same report prompt builder, report parser, model adapter and token budget as session analysis. A single response supplies the report and Memory. Each retained mistake has one `memory` classification, either a fixed skill ID, `word` for vocabulary or null for report-only feedback. Successful and prompted attempts come from `observations`. The server splits these into validated grammar observations and a separate words list. No data is sent back to the conversation partner.

A mistake requires a verbatim learner quote, a meaningful change after text normalization, and the same turn, wording and replacement in the retained report. Repeating a correction with more surrounding context does not create another attempt. Successful evidence also needs a verbatim learner quote and a fixed ID. The server marks a phrase copied from the preceding partner as prompted. It excludes common standalone formulas. A success that overlaps a correction needs independent evidence. Keep an unchanged narrower phrase for another skill or a wider syntactic construction around a local nominal ending error. Reject contradictory claims for the same skill and overlaps with dismissed evidence. The filter can still lose an unrelated success or retain an incorrectly identified skill. A contraction, repeated token or colloquial reduction of ist alone does not count as a Memory error. A small list of equivalent polite request forms also filters preference-only rewrites. A multi-clause quote with a correction shorter than half its original word count is flagged as unsupported. The final caution check excludes routine name introductions, changes of possessor, optional repeated subjects and changes only between common past and present forms of sein or haben. These checks filter Memory evidence only. They do not rewrite the report. The model still judges grammar, acceptable colloquial usage and whether unfamiliar expressions are memorized.

The benchmark and normal session analysis share the same report runner. The app supplies only the fixed skills and current session context. No learner history or revisit flags enter the report prompt.

### Reproduce the benchmark

Use local files outside version control. The dry run verifies the inputs and curriculum and prints the configured model and sample counts without calling it.

```sh
pnpm evaluate:memory data/transcripts-owner.txt ~/Downloads/golden-set.json --dry-run
```

With approval to share submitted dialogue and pay for generation, replace `--dry-run` with `--run`. This uses the recommended model from the app's settings, the configured OpenRouter key and the public-only adapter. It makes one request per labelled conversation. It reconstructs lesson context from the current curriculum because the text export lacks the original session settings. Only the submitted turns, curriculum context and report instructions go to the model. The script prints aggregate comparisons and provider-reported cost. It does not write to the database or save raw model replies.

1. Match each group of golden labels to a conversation using all its exact learner quotes at the specified turn indexes. Resolve ties only when another group uniquely requires one of the candidate conversations. Stop if any match is ambiguous. Skip unlabelled blocks.
2. Deduplicate labels with the Phase 1 observation key. Match each prediction at most once in the same conversation and turn. The strict comparison requires equal quotes after lowercasing, NFC normalization and punctuation removal. A secondary comparison also accepts whole-word containment in either direction. It prioritizes the same skill, then exact quote and then same outcome, using input order for ties.
3. Count agreement on skill and outcome, different skills, same skill with a different outcome, and missed labels as four separate categories. Replacement agreement among matched mistakes is shown separately. A false-mistake candidate pairs a predicted mistake with a labelled success and may overlap a skill disagreement. Extra predictions have no paired reference. Failed reports are listed separately and excluded from the comparison.

These scores measure agreement with provisional labels. Unlabelled model predictions may be valid. Different quote lengths, multiple skills in one sentence, and the reference covering only part of the catalogue limit interpretation. The secondary comparison can pair different decisions within a sentence. Compare both before drawing conclusions about quality.

### Private evidence review and latency

The benchmark runs at most three report requests concurrently across conversations. Each conversation still uses one call. Timing covers generation and server validation, excluding disk writes. Median and p95 use nearest ranks on completed reports. These times measure end-of-session reporting only. For a comparison run, set `MEMORY_BENCHMARK_MODEL` to an authorized OpenRouter model ID. This has no effect on the app.

With explicit permission to retain learner wording, add `--private-audit` to `--run`. It writes validated observations, corrections, words, issue counts and timings to a new owner-only directory in git-ignored `data/`. These local files are private copies outside the database. Deleting a session in the app cannot erase these copies. Delete the directory after review. Do not share or commit it.

After a complete run, use this offline command with the actual directory printed by the benchmark.

```sh
node --import tsx scripts/review-memory.ts data/transcripts-owner.txt ~/Downloads/golden-set.json data/memory-audit-123456789
```

Offline review reapplies the final caution check to saved observations. It lists additional exclusions in the report. Compare the original online counts in `summary.json` with the replay in `review.json`. This cannot recover previously rejected observations or simulate a different prompt.

The command creates `review.md` with each original label, strict and flexible matches, unpaired predictions and vocabulary, plus `review.json` with totals. Optionally add a final argument naming a private JSON file of proposed reference edits. For example, `{"2.0":["dative","The verb governs the dative."],"3.1":[null,"Ambiguous in spoken context."]}` changes a skill or sets aside a label. The key is the one-based transcript block and zero-based deduplicated label position, so keep the input files and their order unchanged. The command keeps original and revised comparisons separate. These provisional revisions do not establish ground truth and never enter a model request.

### Phase 2 grammar checks and independent evaluation

The [grammar checks](../src/server/conversation/memory-grammar.ts) inspect the actual replacement within the learner's turn. A recognized pattern can change the skill ID or withhold the evidence. It cannot change the wording, manufacture an observation or override a dismissed correction. The report remains available. When no narrow check applies, the model's classification still matters.

| Decision | Basis and examples |
| --- | --- |
| Verb case | [Goethe A1, chapter 11](https://lernen.goethe.de/deutschonline/A1/PDF/DE/deutschonline_Redemittel_und_Grammatik_11.pdf#page=4) and [IDS on helfen](https://grammis.ids-mannheim.de/verbs/view/400561/2) support dative for the person receiving help. [Großes Wörterbuch on beitreten](https://www.wissen.de/rechtschreibung/beitreten) specifies dative and the auxiliary sein. [IDS on abholen](https://grammis.ids-mannheim.de/verbs/view/400124/1) identifies the person or thing collected as accusative. A second person's dative can be legitimate, as in *Hol mir das Paket ab*. |
| Preposition case | [Lingolia’s case chart](https://deutsch.lingolia.com/de/grammatik/praepositionen), [IDS on mit](https://grammis.ids-mannheim.de/praepositionen/299660) and [IDS on für](https://grammis.ids-mannheim.de/praepositionen/299321) support the restricted fixed-case lists. [Dative plural](https://deutsch.lingolia.com/files/download/daf/lingolia_daf_v5.pdf#page=45) can change a noun after a numeral. Keep [two-way prepositions](https://deutsch.lingolia.com/de/grammatik/praepositionen/lokal) separate because movement within one place can use the dative. |
| A2 and B1 clauses | The expected skill follows the tested construction, including [indirect questions](https://deutsch.lingolia.com/de/grammatik/satzbau/nebensaetze/indirekte-fragen), [relative pronoun case](https://deutsch.lingolia.com/de/grammatik/satzbau/nebensaetze/relativsaetze), [finite verb position](https://deutsch.lingolia.com/de/grammatik/satzbau/nebensaetze/konjunktionalsaetze) and [purpose versus a simple zu infinitive](https://deutsch.lingolia.com/de/grammatik/satzbau/nebensaetze/infinitivsaetze/uebungen). |
| Inflection and time | The test cases distinguish [adjective endings](https://deutsch.lingolia.com/de/grammatik/adjektive/deklination), [Perfekt](https://deutsch.lingolia.com/de/grammatik/zeitformen/perfekt), [past perfect](https://deutsch.lingolia.com/de/grammatik/zeitformen/plusquamperfekt), [hypothetical situations](https://deutsch.lingolia.com/de/grammatik/verben/konjunktiv) and [passive forms](https://deutsch.lingolia.com/de/grammatik/verben/passiv). |

The references support language judgments. The choice of skill ID and level follows Sprechklar’s checklist. Conservative exclusions are engineering choices. A routine can withhold useful feedback, especially a short word change that resembles a typo. It also checks for changed participants, discarded clauses, repeated source spans, a possible change in direction or time, and a compound replaced by an adjective phrase. These heuristics cannot decide all acceptable spoken alternatives.

The synthetic [dialogues](../scripts/fixtures/memory-transfer.txt) and [reference labels](../scripts/fixtures/memory-transfer.json) are separate from the learner's discussions. Six conversations per level give 15 deliberately incorrect turns and 21 grammatical controls. Each turn has one target label. Other legitimate successes can occur in the same turn. These narrow cases cannot validate the full 62-skill catalogue. Their wording and labels were fixed before testing. Future prompt work should use new unseen examples to check generalization.

Run the fixture with the same model and adapter as the other benchmark. Only use the live flag when model charges are authorized.

```sh
pnpm evaluate:memory scripts/fixtures/memory-transfer.txt scripts/fixtures/memory-transfer.json --dry-run
pnpm evaluate:memory scripts/fixtures/memory-transfer.txt scripts/fixtures/memory-transfer.json --run --private-audit
node --import tsx scripts/review-memory.ts scripts/fixtures/memory-transfer.txt scripts/fixtures/memory-transfer.json data/memory-audit-123456789
```

With those fixture paths the last command computes `transferTotals`. It applies each correction to the original full sentence and compares normalized results. This counts a short, exact repair even if the reference includes more context. It separately counts repaired sentences with the intended skill and any grammar or vocabulary correction on a clean turn. The ordinary flexible metric alone can pair a valid success with an unrelated error in the same sentence.

Use `--blocks=2,5` on the evaluation command to retry only specified failed transcript blocks. Each run has its own output folder. Aggregate only disjoint successful blocks. Timing excludes failed attempts and retry waits. Use `--grammar-replay` on the offline review command to save `grammar-replay.json` and `grammar-replay.md` alongside original outputs. This reapplies the current grammar checks to accepted observations. It cannot recover model omissions, reconstruct already rejected items, reevaluate interactions with filtered successes, or measure new provider speed.

#### How the sources affect reference review

Keep original owner labels unchanged for longitudinal comparison. In a separate reviewed comparison, distinguish “required by a fixed preposition” from “direct object” or “recipient of help”. A dative personal pronoun selected by a verb and one selected by a preceding preposition can look identical. In the first case focus on the verb, in the second focus on the preposition. For a wrong ending on an adjective, classify the inflection even if the noun phrase describes a date. A goal expressed with *um … zu* takes precedence over a generic *zu* infinitive, and a relative-pronoun case choice belongs to the relative clause in this test. These are explicit scoring conventions, not claims that only one grammatical analysis is possible.

A model may miss a required correction and still identify a real, unrelated strength in the same sentence. Check full-turn repairs and false corrections on clean turns separately from the agreement count. Old samples may include ambiguous intentions, colloquial phrasing and other valid answers. The reviewed comparison is provisional and is never sent back to the model.

## Phase 3 — isolated storage and migration

[Migration 0012](../drizzle/0012_memory_v1.sql) creates four tables. A publication records whether a session came from an import or a v1 report, even when it has zero examples. Separate tables hold grammar evidence, provisional words and per-learner forget dates. No backfill runs during schema migration. The migration leaves earlier tables and rows intact.

The [server module](../src/server/memory-v1/storage.ts) has three explicit entry points for saving evidence.

- `analyzePractice` runs when a session ends. One report returns both the feedback and Memory. If saving evidence fails, the report remains available with a warning.
- `importLegacySession(db, learner, id)` maps recognized names, checks linked corrections and returns uncertain labels for review. It makes no model calls. Running it again replaces that import. It skips any session already published from a v1 report.
- `reprocessSession(db, learner, id, generate)` explicitly requests one replacement from a supplied adapter. It preserves the saved report and excludes corrections without an original Memory link. New v1 reports remember eligibility as hashes in feedback. Legacy eligibility depends on surviving observation links. The tests supply a fake adapter.

Both lists are replaced within one transaction. Failure rolls back both lists. A stale report revision or erased transcript prevents publication. Each successful replacement can change row UUIDs. Rejection fingerprints survive these changes. `readMemory` computes scores from the owner's evidence at read time. Raw recognition is excluded. No API route or automatic job enables migration or replay.

An unrecognized forgotten pattern conservatively blocks imports and replay for sessions up to its forget date. Ambiguous names block every candidate skill for that period. Vocabulary has no stable per-pattern IDs, so during replay a legacy vocabulary forget can also withhold older words without a surviving legacy link. New rechecks select a fixed skill ID or word. Previously accepted rechecks can still use an unambiguous saved lesson.

For verification, explicitly set both `DATABASE_URL` and `E2E_DATABASE_URL` to disposable local PostgreSQL databases in a clean shell. Run `node --import tsx scripts/migrate.ts` twice, then `RUN_DATABASE_TESTS=1 pnpm test --no-cache`. The [integration tests](../src/server/memory-v1/storage.integration.test.ts) create random synthetic learners, verify repeated publication and simulate a failure before commit. No real-data rollout or user-interface change belongs to this phase.

## Phase 5 — standard Memory

The comparison period is complete. The board, the session report and the private download now use Memory v1. Opening the page only reads evidence. The old pattern writer, dynamic catalogue, scoring system, preview switch, inline transcript and practice links have been removed. The conversation partner receives no Memory data.

Apply migration 0012 before enabling Memory on another installation. Without it, the board shows an unavailable notice. Reports still save with a Memory warning, and feedback, transcript deletion, session deletion, global reset and the original export still work. Installing the migration later does not replay those reports.

### Earlier records and privacy

- Archived examples stay out of scoring and report highlights until an explicit import. Saved reports keep their feedback. The app never starts an import or replay automatically.
- The private JSON download uses version 2. It includes grammar observations with skill IDs and titles, a separate words list and an archive of earlier examples from sessions without a publication. Once a session has a publication, even an empty one, the download uses only its retained evidence. Each download reads one consistent snapshot for the signed-in learner. Recognition drafts and audio are excluded.
- Forget this skill removes its current examples and blocks older attempts on replay. Delete all learning memory clears both generations of evidence and records a reset date. Both actions keep reports. Dismissing a correction, changing a turn and deleting a transcript also clean up archived sources.
- A successful independent use in a report can show improvement after a previous retained mistake by the same learner on the same skill. Words are grouped separately. Accepting a recheck can update a published session. Rejecting a suggestion does not add evidence.

### Board behaviour

The board starts with the approved 18 topics. Every additional skill with evidence appears in its catalogue group. Extra rows can require scrolling. How to keep a much larger board on one screen is still open. After the last example is removed, its ring stays until reload so keyboard focus can return there.

Select a ring to follow the dots clockwise from the top, then browse examples outside the ring newest first. Words opens newest first. Arrow keys move through the full list. An example outside the ten dots has no pulse. Escape closes the dialog. Open conversation follows the report's existing turn link, which opens the transcript, scrolls and highlights the submitted turn. YouTube searches use only the catalogue search terms.

This is wrong asks for confirmation. Removing an example uses the Phase 3 rejection fingerprint for correct uses, prompted uses, mistakes and words. It removes only the selected Memory evidence and leaves the report intact. A refresh recalculates the ring from the remaining examples.

For the Chrome test, set both `DATABASE_URL` and `E2E_DATABASE_URL` to the same disposable database on 127.0.0.1. Run `pnpm test:e2e e2e/memory-v1.e2e.ts`. The test creates synthetic sessions, saves screenshots in the Playwright output directory and deletes those sessions afterward.
