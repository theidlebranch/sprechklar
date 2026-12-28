# AGENTS.md

Read `PROJECT.md` for the practice flow, `DECISIONS.md` for agreed choices, and `build-plan.md` before sequencing implementation.

## Product rules that must not be broken

1. **Level and context.** Use the learner’s A1–C2 choice and code-owned level constraints. Apply lesson limits when a lesson is selected. Support a session without a deck, lesson or persona.
2. **No long generation pipeline.** One conversation turn is one reply call, plus at most one level retry, and one decision call, plus at most one JSON retry. The decision call only marks goals and never replaces the spoken reply. If it fails, keep the reply and record no new goals. Whole-session analysis is the only large call, and it runs once after the session.
3. **Fail open on level checks.** After one retry, use a parseable, nonempty reply and record its level-check result. Return a typed error when generation produces no usable reply.
4. **Anki owns scheduling.** Read optional target cards and require confirmation for mistake-card or tag writes. Leave review intervals to Anki.
5. **Keep dictation private.** Save final recognition text only with a submitted turn for speaking metrics. Send only the submitted wording to models. Delete recognition text with the transcript. Never store audio.
6. **Do not commit vocabulary exports.** Nicos Weg and Anki data stay local. `data/` is git-ignored.
7. **Follow the scene.** Use the frozen A1 visit for the situation and all visible goals. Start with the learner’s response to that situation. Skip automatic opening turns, staged goal reveals and extra grammar follow-ups. Keep lesson limits, explicit goal forms and optional grammar in custom practice. Answer written proposals even when signed.

## Stack

- Next.js App Router, TypeScript in strict mode (no `any`).
- Server code in route handlers and `src/server/`. Browser code only for UI, microphone and the speech adapter.
- Postgres with Drizzle and Zod. Run Next.js directly for development and on Vercel for production. Both use the same Neon database. Isolate test writes.
- Models and speech are reached through small adapters (`src/server/llm`, `src/server/speech`). Never hardcode a provider or model name; read it from settings and env.

## Folder layout

```
curriculum/            unit JSON files, read-only at runtime
data/                  local exports and fixtures (git-ignored)
docs/                  specs, one per topic
scripts/               validation and import scripts
src/app/               pages and API routes
src/lib/schemas/       Zod schemas shared by server and browser
src/server/            session builder, prompts, checker, analysis, adapters
```

## Conventions

- Every JSON that enters the app (curriculum files, model replies, API bodies, AnkiConnect replies) is parsed with a Zod schema. A parse failure is an error with a useful message, never a silent default.
- Model replies that must be structured are requested as JSON and validated. On invalid JSON: retry once, then return a typed error.
- The checker, session builder and prompt builder are pure functions with unit tests. They must not call the network.
- German text is compared after normalisation: lowercase, NFC, `ß` kept, punctuation stripped. Keep umlauts.
- Store time as ISO 8601 strings and delays as integer milliseconds.
- Validate deployment settings with Varlock. Keep provider credentials server-side and out of logs and client responses. For provider tests and endpoint configuration, read `docs/architecture.md`.
- Small commits, one concern each. Add or update a test with every behaviour change.

## Testing

- Unit tests for checker, session builder, word matching and schemas (Vitest).
- `npm run validate` must pass before any commit that touches `curriculum/`.
- A level-contract test set (`docs/session-and-prompts.md`, "Level-contract test") runs against a real model and is run by hand, not in CI.

## Definition of done for a task

1. Behaviour matches the relevant doc, or the doc is updated in the same commit.
2. Types check, tests pass, `npm run validate` passes.
3. No new provider names, model names or magic numbers outside settings and curriculum.
4. For anything that calls Anki, speech or a model: it has a clear failure state in the UI.

## Working order

Follow `build-plan.md`. Prove text role-play and level control before integrating voice. For scenarios, conversation prompts, goal scoring and practice UI changes, read `docs/conversation-design.md` and check who knows each fact and who must speak. For prompts and recall scoring, read `docs/session-and-prompts.md` and `docs/vocabulary-sync.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
