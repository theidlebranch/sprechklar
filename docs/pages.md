# Pages

Today, Session, Report, Progress and provider setup are the MVP. Additional pages below describe follow-up views. Today is the home screen. Every page lists its route, what it shows, the data it reads, the actions it offers, and the states it must handle (loading, empty, error).

Common layout: top bar with page links, an Anki status dot (green reachable, grey cached), and the current level and unit. Works on a laptop screen first; keep it usable on a phone for the writing session.

## Today `/`

- Shows: learner-selected A1–C2 level, suggestions for learners without a topic, lesson and scenario picker, free-topic input, persona choices, and optional manual or Anki target words. A learner with only a topic and level can start immediately after provider setup.
- Present conversation partners with a role or name and a short example topic. Offer optional portraits where they aid recognition. Everyday roles can be chosen directly or appear as the partner in a lesson.
- Reads: learner profile, CEFR profiles, curated content and optional due cards if a deck is connected.
- Actions: start a session (builds the session spec, then goes to the session page), pull due cards again.
- States: Anki unreachable → show cached words with their fetch time and allow zero targets. First run → ask for level and offer provider setup. Provider or speech failure → keep settings editable and offer typing when the conversation model is available.

## Speaking session `/session/[id]`  (mode = speaking)

- Shows: scenario title and role line, partner's last line as text (a toggle hides it to practise listening), push-to-talk button, live transcript of the learner's current answer, target words as chips (a chip turns green when used), optional countdown, a hint line under the learner's last turn, "Say it simpler" button, "End session" button.
- Reads: session spec, turns.
- Actions: hold to talk or press once to start and stop (setting), "Say it simpler" (sends the learner turn `?` with a flag), replay partner line, type instead of speaking, end session.
- States: microphone permission denied → typed input; speech failed on one turn → offer retry or typing; model failed → "try again" keeps the learner's turn; timer ended → turn is sent as it is; slow replies → show a small waiting indicator after 1 second.
- Hints: one line at most, shown after the partner starts replying, hidden in timer mode.

## Writing session `/session/[id]`  (mode = writing)

- Shows: scenario, chat history, text box, target-word chips, hint line under the learner's last message, "End session" button.
- Reads and actions as above, with typing instead of speech. Browser spell-check is turned off in the text box (`spellCheck={false}`) so mistakes are not hidden.
- Corrections: the optional one-line hint during the chat, full analysis after the session.

## Session report `/session/[id]/report`

- Shows: the transcript with mistakes highlighted, a mistake list (said, better, category, short explanation), target words used independently, repeated after a cue, used with a correction or unused, counts by mistake category, per-stage delay summary (median STT, model, TTS), and a "Send to Anki" button for mistakes.
- Reads: turns, mistakes, cached cards.
- Actions: mark a transcript turn **I didn’t say that**, edit what was said, dismiss an individual correction, or request a recheck. Offer **Delete transcript, keep activity** and **Delete session**. Keep explicit selection for Anki exports. A **Try next** card opens an editable draft with the suggested focus. See `progress.md`.
- States: analysis running → progress text, report appears when ready; analysis failed → show the transcript and a "Retry analysis" button; Anki unreachable → "Send to Anki" is disabled and mistakes stay queued.

## Progress `/progress`

- Shows: completed sessions, conversation minutes and distinct learner word forms, with measured speaking time where available. Show a concrete success and suggested next focus with evidence when enough sessions exist.
- Reads: only the current learner’s session results and progress evidence. Start with a time range and a simple session history.
- Actions: open a supporting report or select **Practise this** on the **Try next** card. Open Today with the suggested focus as a removable input. See `progress.md` for definitions and empty states.

## Levels and units `/levels`

- Shows: every unit for A1 and A2 with level, title, can-do goal, grammar, status (`not_started`, `in_progress`, `done`) and how many sessions were held.
- Reads: curriculum units, learner profile.
- Actions: set the current unit, change the current level, mark a unit as done or reopen it.

## Vocabulary `/vocabulary`

- Shows: cached cards with filters for level, theme, due today, and "often missed". Each row shows lemma, translation, level, theme, correct and missed counts.
- Reads: cards cache.
- Actions: refresh from Anki, open the field-mapping settings.
- States: empty → ask the learner to pick a deck in settings.

## Mistakes `/mistakes`

- Shows: all mistakes grouped by category, newest first, each with said, better, explanation and whether it was sent to Anki. A small chart of mistakes per category over the last 10 sessions.
- Reads: mistakes.
- Actions: filter by category or unit, send unsent mistakes to Anki, delete a wrong mistake.

## Onboarding and admin `/settings`

- Shows and edits: separate conversation model, STT and TTS settings. For each, offer a hosted provider with an API key or a compatible endpoint URL and the required model or voice options. Keep Anki configuration optional. Let the learner edit their level and feedback preferences independently.
- Reads and writes: public settings and server-side provider configuration. Display configured status or a masked indicator for saved credentials.
- Actions: send one model test prompt, transcribe a short sample, play a short TTS sample, and test the optional Anki connection. Show success, latency and a clear reason when a test fails.

## API routes (first cut)

| Route | Purpose |
| --- | --- |
| `POST /api/sessions` | Build and store a session spec, return the session id |
| `POST /api/sessions/[id]/turns` | Add a learner turn, return partner turn and optional hint |
| `POST /api/sessions/[id]/end` | End the session and run analysis |
| `GET /api/sessions/[id]/report` | Report data |
| `POST /api/mistakes/send` | Send selected mistakes to Anki |
| `GET /api/anki/due` | Due cards (fresh, with cached fallback) |
| `GET /api/health` | Anki, model and speech status |

Every route validates its input with a Zod schema and returns typed errors with a stable `code` field.

## Later (not in version 1)

Persona-specific voices, achievements and group conversations can follow the single-partner role-play flow. The MVP stores persona context with the session.
