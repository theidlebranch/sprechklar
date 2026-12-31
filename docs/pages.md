# Pages

Today, Session, Report, Progress and provider setup are the MVP. Additional pages below describe follow-up views. Today is the home screen. Every page lists its route, what it shows, the data it reads, the actions it offers, and the states it must handle (loading, empty, error).

## Current interface

On desktop, Command+B or the sidebar toggle switches between labels and an icon rail. Narrow screens use a horizontal icon bar. The account menu contains Settings, Theme, About and hosted sign-out. Owners have a separate Users link. Main pages share a full-width heading row above content up to 68rem wide, with 16px gutters on phones. Tailwind utilities and the shared theme in `src/app/globals.css` carry the landing page’s violet and gold into light and dark modes. Practice starts with the situation and cast visible. Once the first turn is saved, Show situation reopens the briefing. Memory at `/memory` shows skill rings and vocabulary corrections and offers a JSON download in the heading. The previous `/settings/memory` address redirects there.

[Browse grammar](grammar-practice.md) opens `/grammar`. Search the selected level by title, German term or checklist ID. Choose one of two situations per topic, expand the optional rule, then start. **Create a conversation** supports A1–B1 level-only starts, custom topics, everyday roles and custom partner or grammar descriptions. **My conversations** stores setups explicitly saved on this device’s deployment. The daily suggestion remains separate.

When there is supporting evidence, **Continue practising** below the daily pick opens an editable draft. The latest ready report links to **Practise this** and Progress offers **Try next**. Progress groups saved examples by focus, and History lists each completed attempt once.

Use **Add words**to open the vocabulary dialog before starting a conversation. Done keeps the entries for that setup. Cancel or Escape restores the previous selection. Starting directly requires no vocabulary step.

**Browse lessons** opens `/lessons`. The catalogue groups lessons by level. Choose a scenario and start directly from its situation. Today offers custom practice with optional vocabulary and grammar. Each scenario shows New or the number of finished sessions with a learner submission. Hide counts if history is unavailable.

New lesson sessions show the completed count and whole read-only goal list immediately. The attempt number is available to screen readers and in the report. A1, A2 and B1 scenes describe the encounter before the learner’s first message. A check and strikethrough mark a success. A goal labelled “With a correction” counts equally and the report shows the original phrase and suggested revision. The learner says goodbye to end spoken dialogue. In written exchanges a polite closing can appear on any message. The final sign-off completes the exchange once the learner has responded and met the other goals. The partner answers until then and returns the goodbye once that goal is reached. The learner can read the farewell and open the report or end a session early. Round and goal results stay in the saved session. Badges under the conversation title name the learner, the person who replies, and anyone else in the room. History lists completed sessions and links to their reports. Settings groups provider controls with model testing and saving.

The practice screen combines typing and dictation. Enter sends, Shift+Enter adds a line, and recording has explicit start and stop controls. Speak can start again while the draft already has text. Each take is inserted at the cursor, and a selection is replaced. The composer stays visible while the conversation scrolls. A draft can change during a level retry. Only saved replies offer playback and simplification. Retry reply reuses the pending learner turn. Reports show corrections under the submitted message. Highlight the quoted wording, show the suggested German and explain the change when analysis is available. Merge overlapping live suggestions with report corrections.

The route descriptions below also cover planned features such as Anki and timer mode.

## Today `/`

- Shows: learner-selected A1–B1 level, suggestions for learners without a topic, free-topic input, persona choices, and optional manual or Anki target words. A learner with only a topic and level can start immediately after provider setup.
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

- Default to **Simple** and remember the learner’s **Simple** or **Nerd** selection across reports. Show session context, attempt and supported goals, up to two quoted successes and two spoken changes with German playback. Keep writing suggestions, word lists and transcript collapsed. Turn links open the transcript. Only featured spoken changes are highlighted in Simple.
- Show measured speaking time, replies, distinct words and independent recall among scored targets. A dash means unavailable. **Nerd** adds retained skill evidence, corrections and per-reply measurements. Response latency runs from partner playback end to first typing or speech. Character edit distance includes all changes to recognition and does not establish self-correction. Recognition stays on the server.
- Compare measured speech seconds, words per trusted reply and mean measured latency against available session values in the five preceding retained sessions with trusted replies. Only earlier retained mistakes by this learner in the same skill support improvement claims.
- **Practise again** starts the same setup with its targets. Keep the review state and retry outside the transcript while it updates.
- Read saved turns, metrics and corrections. Only active practice offers simpler partner replies. The report keeps submitted text read-only and allows correction dismissal and rechecks.
- When a follow-up is available, **Practise this** opens an editable draft. Keep both confirmed deletion options below the transcript, **Delete transcript, keep activity** and **Delete session**.
- Show the transcript while checking corrections. Offer **Retry analysis** if analysis fails.

## Progress `/progress`

- Shows: completed sessions, conversation minutes and distinct learner word forms, with measured speaking time where available. Show a concrete success and suggested next focus with evidence when enough sessions exist.
- Reads: only the current learner’s session results and progress evidence. Start with a time range and a simple session history.
- Actions: open a supporting report or select **Practise this** on the **Try next** card. Open Today with the suggested focus as a removable input. See `progress.md` for definitions and empty states.

## Levels and units `/levels`

- Shows: every unit for A1, A2 and B1 with level, title, can-do goal, grammar, status (`not_started`, `in_progress`, `done`) and how many sessions were held.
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

OpenRouter setup comes first on mobile. Show links to create a key and check credits. Preselect recommended models for conversation, goal checks, and the shared corrections and memory report. Each menu offers only presets tested for that task. Reasoning and reply limits are automatic. **Test and save** sends one German greeting request and one synthetic structured goal check. If the report uses another model, also check it with a short empty report. Explain that these tests use credits. Stop at the first failure, keep the draft editable and leave existing settings intact. After success, show the sample reply, total test time and a link to start practising.

Private local deployments may still use the operator’s approved compatible endpoint. Its model IDs and reasoning settings depend on that deployment. Keep a separate **Test connection** for a short German greeting and allow saving or restoring deployment defaults.

- Shows and edits: separate conversation model, goal-check model, STT and TTS settings. For each, offer a hosted provider with an API key or a compatible endpoint URL and the required model or voice options. Keep Anki configuration optional. Let the learner edit their level and feedback preferences independently.
- Reads and writes: public settings and server-side provider configuration. Display configured status or a masked indicator for saved credentials.
- Actions: test the selected models, transcribe a short sample, play a short TTS sample, and test the optional Anki connection. Show success, latency and a clear reason when a test fails.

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

Completed text sessions open the report at `/session/[id]/report`. The saved transcript
and learner counts appear as soon as the session ends. The report refreshes while
feedback is preparing and offers Retry analysis if feedback is unavailable.

History at `/history` lists the learner’s completed sessions with retained
transcripts, newest first. Each session opens its saved report.

During practice, click the microphone to start or stop on-device dictation.
Words appear live in the message editor, starting at the cursor. After stopping, the learner can edit
the final text before sending and can record again from a new cursor position. Sending saves the submitted text and original final dictation. The composer discloses this before submission. Only submitted wording goes to the model.
Typing remains available between recordings.

## Shared UI preview

Visit `/preview/ui` to exercise the shared controls in `src/components/ui` without creating a session. The preview uses sample vocabulary and a preview identity. StartSetup accepts a stable learner ID, a unique scenario ID (include the unit if needed), My words labels, eligible grammar choices and an onStart callback. Remember stores the validated setup in this browser under that learner and scenario. Unchecking removes it.

Start sends one SessionSetup object to the callback. Its five-word limit, saveToMyWords and partnerFirst options are for the UI. The current session endpoint accepts three targets and lacks those flags. Keep the preview object separate from live requests until the endpoint supports it.
