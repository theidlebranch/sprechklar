# Build phases (original draft)

> See `../build-plan.md` for the current implementation order and release gates. This draft predates A1–C2 open practice, optional Anki, provider onboarding and Docker/Vercel deployment.

Order: the riskiest idea (level control) first, voice only after text conversations behave. Do not start a phase before the previous one meets its done criterion.

## Phase 0: Project setup

- [ ] Create the Next.js (App Router) project with TypeScript strict, move the existing `src/lib/schemas`, `curriculum` and `scripts` into it.
- [ ] Add Vitest, ESLint, `.env.example` (model URL, model key, model name, Anki URL, Anki key).
- [ ] Add SQLite with Drizzle and the five tables from `docs/data-model.md`.
- [ ] Keep `pnpm run validate` and `pnpm run typecheck` working.

Done when: `pnpm run dev` shows an empty Today page, tests run, and the schemas import in both server and browser code.

## Phase 1: Level contract (no interface, script only)

- [ ] Curriculum loader with Zod validation and clear errors.
- [ ] Session builder as a pure function with tests (`docs/session-and-prompts.md`, section 1).
- [ ] Known-words builder and checker with tests (sections 2 and 4), including the listed edge cases.
- [ ] Prompt builder with snapshot tests (section 3).
- [ ] LLM adapter for an OpenAI-compatible endpoint, with latency measurement.
- [ ] A script `scripts/run-session.ts` that plays a scripted learner against the model and prints each reply with its check result.
- [ ] Run the model selection test (section 7) and write the chosen model into `DECISIONS.md`.
- [ ] Write more A1 and A2 units until the unit list covers the learner's real current topics (aim for 8 per level).

Done when: the level-contract test (section 8) passes: at least 9 of 10 sessions stay inside the limits for every reply after retry, and the author reads a few sessions and agrees the German is right for the level.

## Phase 2: Text chat and report

- [ ] Today, Writing session, Session report pages (`docs/pages.md`).
- [ ] Turn API with retry and fail-open behaviour; store turns and checks.
- [ ] Rule-based hints (section 5, rules only, no model).
- [ ] Post-session analysis with the evidence check and merge (section 6).
- [ ] Mistake list on the report page.

Done when: the author can finish a writing session, see a report with mistakes that match what they actually wrote, and no invented mistakes appear in three test sessions.

## Phase 3: Anki

- [ ] Anki adapter with Zod-validated responses, ping and banner (`docs/vocabulary-sync.md`).
- [ ] Field mapping, card import, forms generation script and cache.
- [ ] Due words become target words; word detection updates counters.
- [ ] Mistake cards: send to Anki, deduplicate, `repeat-mistake` tag.
- [ ] Vocabulary page and Levels page.

Done when: a real session uses due words from the author's deck, the report shows which were used, and confirmed mistakes appear as cards in `German Trainer Mistakes` inside Anki.

## Phase 4: Voice

- [ ] Run the speech test plan (`docs/speech-test-plan.md`) and write the decision at its top.
- [ ] Speech adapter interface with the chosen providers.
- [ ] Speaking session page with push-to-talk, transcript, hidden-partner-text toggle and replay.
- [ ] Per-stage latency stored on every turn and shown on the report.
- [ ] Typed fallback on every speech failure.

Done when: a full speaking session runs end to end, the median time from end of speech to start of the partner's audio is known from stored numbers, and the author judges the speed good enough for conversation.

## Phase 5: Mistake loop and the rest of the pages

- [ ] Weak-grammar selection from the mistake log feeds the next session spec.
- [ ] Model-assisted hints running in parallel with the reply (optional, behind a setting).
- [ ] Mistakes page, Settings page with connection tests.
- [ ] Missed target words tagging.

Done when: after a session with repeated article mistakes, the next session's spec has `weakGrammar = "article-gender"` and the conversation creates chances to practise it.

## Phase 6: Extras

- [ ] Stretch mode and timer mode polish.
- [ ] B1 units.
- [ ] Characters with their own voice and prompt.
- [ ] Group conversations.
- [ ] Achievements as rules over past sessions.
- [ ] Mochi adapter.

Each extra gets its own short spec in `docs/` before it is built.
