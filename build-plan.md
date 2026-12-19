# Sprechklar MVP build plan

## Current release order

Prioritise [private hosting](docs/private-beta.md) before Anki. The learner accepted current speech for the beta. Formal benchmarks and Anki remain deferred. Verify Google login, two-account isolation and a real hosted report before inviting testers.

## Grammar and personal practice checkpoints

Use [Grammar practice](docs/grammar-practice.md) for topic coverage and the learner flow. Verify each batch against its situations before marking it complete.

- [x] 0 · Existing practice baseline. 81 tests including database integration, 14 Chrome tests, type checking, lint and curriculum validation passed.
- [x] 1A · Browse the 72-topic checklist on Today.
- [x] 1B · Three pilot points across six situations. Local model passed 6/6 coached overshoot checks and 10/10 ordinary mixed checks. See pilot review in the grammar notes.
- [x] 1C · Follow-ups from reports, Today and Progress. Reopening, clearing, starting, dismissing and restoring tested in Chrome. 97 tests including Postgres, 17 browser tests and production build passed.
- [x] 1D · All 21 A1 topics have two reviewed scenarios. 42 pairings checked, 97 tests and 17 Chrome tests passed, production build passed.
  - [x] 01–04 · Present tense, word order, questions and negation.
  - [x] 05–09 · Nouns and cases, including pilot 07.
  - [x] 10–14 · Pronouns and verbs, including pilots 12 and 13.
  - [x] 15–18 · Past events, polite phrases, time and place.
  - [x] 19–21 · Connections, comparisons and word building.
- [x] 2A · Open A1–B1 topics, saved setups and everyday roles. Local model 3/3 open fixtures. 105 tests, 20 Chrome tests and production build passed.
- [x] 2B · All 24 A2 topics, 48 open situations. Browser check starts adjective endings without the shopping lesson exclusions.
  - [x] A2 01–06 · Reasons and clauses
  - [x] A2 07–12 · Past tense and verb patterns
  - [x] A2 13–18 · Position, cases and pronouns
  - [x] A2 19–24 · Descriptions, advice and time
- [x] 2C · All 27 B1 topics and 54 open situations. All 144 topic–situation pairings checked. 107 tests including Postgres, 22 Chrome tests, lint, type checking, curriculum validation and production build passed.
  - [x] B1 01–06 · Connections and questions
  - [x] B1 07–12 · Infinitives and tenses
  - [x] B1 13–17 · Passive, hypotheses and relative clauses
  - [x] B1 18–22 · Possession and descriptions
  - [x] B1 23–27 · Pronouns, degree and word formation
- [x] 3A · Manual vocabulary recall. Verified zero to three targets across lessons, grammar and open practice, frozen forms, four evidence outcomes, retry-safe counts, Progress and editable follow-ups. 136 tests including isolated Postgres, 23 Chrome checks, lint, type checking, curriculum validation and production build passed. Chrome used a test provider. Review natural openings with the real local model when available.
- [x] 3B · Feedback controls and transcript management. Verified both deletion modes, disputed and revised messages, correction dismissal, targeted rechecks with review, and revision protection during retries and in-flight analysis. Recall, Progress, coaching and follow-ups use retained evidence. 160 tests including isolated Postgres, 24 Chrome checks with a test provider, type checking, lint, curriculum validation and production build passed. Apply migration `0005_report_feedback` before use. See [Progress](docs/progress.md#revision-and-review-rules).
- [ ] 3C · Speech qualification. Run the recorded error and latency checks in phase 4 and confirm recovery with real microphone input.
- [ ] 3D · Local Anki. Verify due and cached reads, note identity, confirmed writes and retry safety while leaving scheduling to Anki.
- [ ] 3E · Private hosting and release. Verify protected persistence, provider comparisons, recovery and the phase 6 release scenarios with approval for external changes.

## Original implementation order

Follow these checkpoints for the speaking coach. The detailed engineering phases below retain their acceptance checks and deployment requirements.

0. **Visual direction accepted.** Today offers a daily rotation with 24 reusable lesson illustrations with a rolling seven-day summary and lesson cards. History and reports share the warm themes. See [Interface](docs/interface.md).
1. **Vocabulary browser implemented locally.** [Import Nicos Weg](docs/vocabulary-sync.md) from local Anki or shared packages. Local text exports stay outside Git. Remaining work includes private hosted storage and cumulative CEFR profiles for open practice.
2. **Personal progress implemented.** The charts and daily report links read current learner sessions, including earlier conversations. The first 47 essentials are grouped by observed use. Each lesson offers two optional starters. [Glossary](docs/glossary.md) covers distinct and reused forms. See [Progress](docs/progress.md).
3. **Essentials.** The 47 expressions now have task examples, last use and evidence of uncued use across conversations. Today explains a matching lesson and offers one optional focus from up to three choices. See [Progress](docs/progress.md). A bounded word network remains open. See [manual recall](docs/vocabulary-sync.md) for selected expressions.
4. **Guidance.** Open A1–B1 practice, custom topics, everyday roles and one editable focus are available. See the checkpoints above for level evaluations. Character simulations and hosted comparison remain open.
5. **Communication.** Use the existing analysis call to recognise a completed task, highlight one specific success and offer one next step. Keep optional self-reported confidence separate from observed recall.

Live deck sync, confirmed exports, real speech qualification and deployment checks remain tracked below. Verify redistribution rights before any public catalogue release.

## What ships

German speaking practice at any learner-selected level from A1 through B1, with one Next.js codebase for local Docker Compose and private Vercel use. Start from a suggestion, a CEFR lesson or situation, a learner-written topic, or a fictional, real or historical persona discussing a topic. Any of these can include a few optional manual or Anki targets. Practise by voice, hear an in-character reply, and finish with transcript-backed corrections and recall results.

Ship the 24 A1 chapters and three existing A2 lessons as the curated catalogue and support A1–B1 through open practice. Start with a curated mix of everyday roles and fictional, real and historical personas. Include everyday partners such as a bank clerk, waiter, hairdresser, doctor, professor and coworker. Test a lesson, a free-topic discussion, everyday role-play, a character-led dialogue and a level-only start. Add optional portraits where they help learners choose. The owner can supply additional lessons later. Pricing and feature tiers are outside the current scope. When vocabulary practice is enabled, propose up to three relevant targets as a starting default and let the learner edit or clear them. Anki continues to schedule reviews.

Today starts a session from whichever context the learner provides. Onboarding or admin provides independent model, transcription and speech-output configuration with test requests. Session supports push-to-talk, transcript, replay and typed fallback. Report shows evidence-backed corrections and recall status, with **Send to Anki** available locally. Progress shows session activity, what is sticking and a suggested next focus. A larger catalogue, standalone writing page, timer, Mochi and a hosted Anki bridge can follow the core loops.

## Inconsistencies and MVP decisions

The latest product brief governs the user flow. Use `AGENTS.md` for engineering invariants and `DECISIONS.md` for earlier choices. The agreed Docker Compose, Vercel, Postgres and Varlock setup revises the earlier SQLite and localhost-only defaults. Reconcile those decisions in the relevant project docs when implementing the setup. Use the detailed specs and existing schemas as the starting point for implementation. The `docs/German Speaking Trainer Project Overview.md` captures the earlier design. The decisions below are proposed where the sources leave a choice open.

| Area | What disagrees | MVP decision |
| --- | --- | --- |
| Stack and scope | The overview proposes a separate React and Node API, A1–B1 and Anki or Mochi. The earlier scaffold centred A1/A2 lessons, live Anki and local SQLite. | One Next.js App Router app, one Drizzle/Postgres schema, A1–B1 practice, and a shared session UI. Run the app and Postgres in Compose locally. Deploy the app to Vercel with Neon for the private hosted version. |
| Targets and known words | `PROJECT.md` describes 5–7 due targets. The session spec fills the set to five from non-due cards, while the schema permits ten. The latest brief makes targets optional. The overview includes unit vocabulary in the known set, while the detailed formula omits it. | Start with zero targets unless the learner adds some. Propose up to three from manual entry or Anki selection. Use the reviewed CEFR vocabulary profile, optional lesson forms and target forms for the checker. A personal deck can supply supplemental context. |
| Level checks | The overview’s Strict/Normal/Stretch limits are global. The detailed specs use per-unit limits and Stretch adds two unknown words. The prompt requires one question and scoped grammar, but the checker only describes length, unknown forms and a heuristic for English. The overview also calls for glosses, while the partner is prompted to use plain spoken German. | Start with the selected CEFR profile’s limits and apply any tighter lesson limits. Keep Stretch as a proposed two-word increase to the unknown-word budget. Check sentence length, distinct unknown forms, empty replies, question count and obvious English leakage. Review naturalness and grammar by hand. Keep spoken replies in German and use English by default for A1/A2 explanations outside the spoken reply. |
| Retry and hints | The agent rules cap each turn at one reply call plus one level retry, and one decision call plus one JSON retry. The architecture and prompt specs allow a separate live hint call. | Allow two generation attempts total for a partner reply. Use the second nonempty, parseable reply and log any remaining level violation. Surface a typed error if neither attempt produces a usable reply. The decision call only marks goals and does not replace the reply. Keep live hints optional, deterministic and limited to high-confidence rules. |
| Corrections and Anki writes | The overview says read-only yet offers mistake-card writes. The decisions say every mistake becomes a card. The sync and report specs require confirmation, and the outage text leaves the status of unsent mistakes ambiguous. | Read due cards and leave review scheduling in Anki. Send only corrections the learner explicitly selects. Keep uncertain speech findings out of card export. Save failed confirmed sends for explicit retry and deduplicate them. |
| Card mapping and usage | The sync spec assumes German on the front, while the local practice export has English fronts and German backs with audio markup on some cards. The matcher describes whole tokens, but the export includes complete phrases. The word-usage rules collapse incorrect use and non-use, and can increment misses twice. | Map German and meaning explicitly and preview on the real deck. Support Unicode-aware token and contiguous phrase matching. Report **used independently**, **repeated after a prompt**, **used with a correction** and **not used**. Apply one usage update per target per finished session. |
| Data contracts | The settings UI calls for deck mappings and model configuration that the profile schema lacks. Targets are stored only as lemmas despite the need to trace usage to a card or note. The sample analysis presents a partial model payload, while the stored mistake schema requires application fields. | Add a validated boundary shape for each external payload, separate from persisted types. Store target identities and forms with the session and preserve only submitted learner input. Use a typed Varlock schema for server configuration. Vercel stores hosted secret values and Compose injects local values. |
| Build order and gates | The overview schedules voice before Anki, uses 20 A2 model sessions, and proposes 8/10 preserved speech errors. The detailed phases put the level contract and text path first, use a 9/10 mixed-session gate, and the speech test uses 14/20. | Prove the level and role-play loop in text, then add voice and manual recall before integrating Anki. Run the detailed model and speech tests. Treat two seconds end-of-speech to first audio as a target and record whether real turns feel usable. |

## Local and hosted setup

| Component | Docker Compose on the Mac | Private Vercel deployment |
| --- | --- | --- |
| App | `web` container serves the browser through `127.0.0.1:3000`. | Vercel builds and runs the same Next.js project from Git. |
| Database | `web` reaches the `db` container at `db:5432`. Postgres uses a named volume. Its port stays on the Compose network. | Neon Postgres uses the same schema and migration files. Give Preview and Production separate database credentials and use a pooled runtime connection. |
| Model | The app configures model, STT and TTS separately using supported keyed providers or reachable compatible URLs. | The same settings use hosted providers or approved endpoints reachable from Vercel. |
| Vocabulary | Anki Desktop stays on the Mac. The `web` container tries `http://host.docker.internal:8765` with Anki’s loopback binding intact. | Choose targets manually or start without them. Enable small explicit imports after the first hosted session works if they help. |
| Secrets | Compose injects deployment values at startup. | Vercel injects each environment’s deployment values. |
| History | Use local Postgres by default, or configure the same dedicated Neon database as the hosted instance if opting into shared history. | Use dedicated Neon storage. Keep development and previews on separate data. |

Test the Anki route from inside `web` on the actual Mac before building the adapter. Docker’s port publishing is for browser-to-container traffic. Container-to-host traffic uses Docker Desktop’s host address. If Anki’s loopback listener is unreachable from the container, test a narrowly bound host relay and leave AnkiConnect off the LAN. Let sessions with optional targets continue while the connection is unavailable. Test the local model endpoint from inside `web` the same way. [Docker Desktop networking](https://docs.docker.com/desktop/features/networking/networking-how-tos/) · [Compose networking](https://docs.docker.com/compose/how-tos/networking/) · [AnkiConnect](https://github.com/ankicommunity/anki-desktop-addon-connect)

Commit a Varlock `.env.schema` as the configuration contract. Define typed URLs, mode and provider enums, and which values are required per environment or provider. Mark `DATABASE_URL`, model API keys and any `ANKI_CONNECT_KEY` as sensitive. Use the Next.js integration for validation, typed server config and supported redaction and leak checks. Load local secrets at container startup, outside Git and image layers. On Vercel, use the Next.js integration’s documented build flow and scope values to the relevant environment. Keep local Anki settings optional in hosted mode. Settings entered through onboarding are persisted separately from the Varlock environment. See `docs/architecture.md` for ownership, encryption and endpoint restrictions. [Varlock schema](https://varlock.dev/guides/schema/) · [Varlock Next.js integration](https://varlock.dev/integrations/nextjs/) · [Vercel environment variables](https://vercel.com/docs/environment-variables)

## Build sequence

Follow the numbered tasks within each phase. Task 6.4 starts as soon as a complete local session saves a report. Use the completion checks to decide when each phase is ready.

### 1. Set up the app around the scaffold

1. **App and checks.** Keep the curriculum, Zod schemas and validator. Set up Next.js App Router, strict TypeScript, Vitest and linting.
2. **Persistence.** Add Drizzle/Postgres migrations for the five logical tables in `docs/data-model.md`. Add fields for session state, deck caching and safe retries as needed.
3. **Local runtime.** Add the Dockerfile and Compose services for `web` and `db`, with a named database volume. Keep deck exports under Git-ignored `data/`.
4. **Deployment configuration.** Wire the Varlock Next.js integration and the sensitive settings defined above.

**Completion checks**

- A fresh `docker compose up` starts both services, applies the documented migration and serves Today.
- Database contents survive container recreation. Incomplete configuration produces a useful error.
- Curriculum validation, type checks and tests pass.

### 2. Prove the level contract from the command line

1. **Session rules.** Build and unit-test CEFR profiles, the curriculum loader, session construction, German normalisation, the prompt and the checker. Freeze context and limits at session start. Use reviewed level vocabulary that works before Anki is connected.
2. **Practice entry points.** Add scripted fixtures for a suggestion, a curated situation, a custom topic and each persona category. Cover every A1–B1 level in open practice, including sessions with zero targets and no lesson.
3. **Model configuration.** Use one server-side OpenAI-compatible client with a configurable endpoint, model and credential. Design independent onboarding and admin settings for conversation, transcription and playback. Implement a short real model connection test that respects the endpoint policy and keeps credentials private. Apply the same policy to practice requests.
4. **Model comparison.** Run the same fixtures against the laptop’s Gemma 4 variant and a keyed endpoint. Record the model, automated rule compliance, latency and hosted cost where applicable. Record German-speaker review separately, including role consistency, level fit and higher-level nuance and register.

**Completion checks**

- At least 9 of the 10 mixed A1/A2 scripted sessions pass after any retry.
- Each A1–B1 level has an open-practice fixture. Any gaps in model or human-review evidence are recorded before release.

### 3. Build the text path and report

1. **Start and practise.** Build Today and the session screen around typed input, with optional manual vocabulary targets. Save the frozen session spec.
2. **Save and retry turns.** Preserve submitted learner input and save it before calling the model. Use a request or turn ID so retrying after a timeout attaches at most one partner reply.
3. **Finalise and report.** Close the session once and save versioned deterministic metrics. Run one whole-transcript analysis for evidence-backed corrections, strengths and next focus. Check each quote against the cited learner turn. See `docs/progress.md`.
4. **Recover and guide.** Show the saved transcript and offer an explicit analysis retry after failure. Add narrow rule-based live hints where accuracy is testable.

**Completion checks**

- Finish a text session, refresh and recover it, and retry a failed turn without duplicates.
- Inspect three sample reports and verify the quoted evidence. A failed analysis leaves the transcript accessible.

### 4. Qualify speech and add voice practice

1. **Benchmark German speech.** Use a small harness and the fixtures in `docs/speech-test-plan.md`. Try browser transcription and playback first, and compare a fallback provider if required. Record error retention, latency, German voice clarity and cost. Document where each option processes audio.
2. **Add voice to practice.** Use an explicit mic start and stop. Show live transcription in the message field, let the learner edit before sending, and send and store only the final submitted text. Play and replay the German partner reply. Keep audio ephemeral.
3. **Handle failure in the session.** Fall back to typing when mic permission is denied or transcription fails. Keep the partner’s text visible when playback fails.
4. **Configure speech providers.** Add independent keyed and compatible endpoint options and onboarding/admin tests for the selected speech adapters. Test transcription with a short learner-recorded sample and test playback with a fixed German phrase.
5. **Validate a full voice turn.** Measure end-of-speech to first audio, plus transcription, model time including retries, and playback startup. Record the learner’s assessment of the pace.

**Completion checks**

- The recogniser preserves at least 14 of 20 deliberate mistakes. The selected voice scores at least 4/5 for clarity.
- A real Chrome voice session can be completed and its report reopened from History. Verify both zero-target and manual-target sessions when the latter are available.
- Permission denial and speech failures recover in the same session. Median and p90 turn latency are available for the release decision.

### 4.6. Refine the interface and stream replies

- Use pnpm, shared layout and UI SDK controls across Today, Settings, History, practice and reports. Keep lesson and scenario selection together.
- Stream provisional partner text. Replace a retry in place, persist the checker’s selected reply and speak only that reply.
- Exercise keyboard, mobile, microphone fallback, interruption, recovery and report reopening in Chrome with an isolated database. Keep real voice qualification separate.

### 5. Connect Anki and measure active recall

1. **Score vocabulary recall.** Exercise the scoring with manual targets first. Freeze target forms at session start and prompt the partner to create a natural opening to use each expression. Match normalised tokens and phrases using reviewed common inflections. Extend offline form generation only if matching and model evaluations show a gap.
2. **Classify and report use.** Count learner turns only. Distinguish independent recall, prompted repetition, use needing correction and non-use. Ground results in turn evidence and apply counters once on finalisation.
3. **Connect Anki and map fields.** Build the server-side AnkiConnect adapter using `docs/vocabulary-sync.md`. Check connectivity, choose the deck and preview the German and meaning field mappings. Strip display markup and audio markers, group sibling cards of one note and retain stable source IDs.
4. **Offer due targets.** Show fresh or cached due words with the cache timestamp. Without a usable connection or cache, allow zero targets.
5. **Use results in later practice.** When they fit the selected unit, feed the recent miss rate and one recurring, confirmed grammar category into the next session.

**Completion checks**

- Select real due cards, practise with or without a target, and verify an inflected word or phrase appears under the expected recall status.
- Practise with Anki closed. Anki continues to own scheduling.

### 6. Close the feedback loop and ship both modes

1. **Build Progress.** Show per-learner sessions, conversation minutes, distinct learner word forms, an evidence-backed success and a suggested next practice when supported. Make **Try next** open an editable draft. Keep numeric analytics in their own session-linked record. Deduplicate retained word forms across the selected date range and verify totals through retries and outages.
2. **Handle transcript and feedback changes.** Verify transcript-only deletion, disputed speech, dismissed corrections and explicit targeted rechecks. Ensure a revision, retry or in-flight analysis cannot restore discarded findings or restart analysis after deletion.
3. **Export confirmed corrections.** Add **Send to Anki** for explicitly selected, evidence-backed corrections. Use the configured mistake deck, a stable correction identity and the returned note ID. Keep unselected corrections local. Verify a retry after disconnect creates no duplicate and practice never marks existing cards as reviewed.
4. **Deploy a private preview.** Once a complete local session saves a report, deploy the same app to Vercel behind authentication with Neon persistence. Apply migrations against the intended database. Check hosted onboarding and admin settings separately from deployment credentials, then test a session with manual or zero targets, its saved report and provider errors. Keep Anki actions local. [Neon connection pooling](https://neon.com/docs/connect/connection-pooling) · [Vercel Authentication](https://vercel.com/changelog/protect-production-deployments-for-free-on-every-plan)
5. **Verify history and ownership.** If the learner opts in, test both app instances against the same dedicated personal database. Ship independent histories if sharing is unsuitable. Keep learner ownership explicit for future access controls.
6. **Document setup and recovery.** Cover Compose, migrations and backup, local models, AnkiConnect, deck mapping, audio permissions and Vercel environments.
7. **Run the release scenarios.** Check a fresh install and two consecutive real local voice sessions. Use a due expression and export one selected correction in the first. Verify that a missed expression or confirmed recurring error can shape the second. Exercise a level-only start, custom topic, persona role-play, zero targets, Anki closed, mic denied, failed provider tests, model timeout and failed analysis. Keep the coworker lesson among the fixtures.

**Release checks**

- Local voice works with the real deck. A protected hosted voice session saves its report in Neon.
- Progress reflects saved sessions without counting retries twice. Both model configurations and recovery paths have been exercised.
- The learner approves the pace and usefulness. Build, lint, type checks, tests and curriculum validation pass.
- Record the chosen providers and measured results in the decision and test docs.
