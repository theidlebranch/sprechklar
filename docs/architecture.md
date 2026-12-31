# Architecture

## Overview

```
Browser (Next.js pages)
   │  mic / speaker, push-to-talk, browser speech adapter
   ▼
Next.js server (route handlers)
   ├─ session builder   CEFR profile + chosen context + optional targets → session spec
   ├─ conversation loop prompt → reply model → checker → (retry once) → reply
   ├─ decision model        learner turn → goals, in parallel with the reply
   ├─ checker           sentence length, unknown words
   ├─ analysis          full transcript → mistakes, words used, report
   └─ adapters ──► AnkiConnect (optional, local deployment)
                ├─► separate STT and TTS providers
                └─► Language model (OpenAI-compatible endpoint)
Stores: curriculum/*.json (read-only), Postgres (sessions, turns, mistakes, cached cards)
```

The browser sends turns to the Next.js server. Provider calls use server-side adapters except any explicitly enabled browser speech fallback.

## Components

| Component | Responsibility | Pure? |
| --- | --- | --- |
| `curriculum loader` | Read and validate unit files at startup | No (file read) |
| `session builder` | Freeze level profile, selected context, optional targets and limits | Yes |
| `prompt builder` | Turn a session spec into system and turn prompts | Yes |
| `checker` | Test a partner reply against limits | Yes |
| `conversation loop` | Call the reply model and the decision model together, check the reply once, store the turn | No |
| `analysis` | One model call on the full transcript, then code-side merge | No |
| `word matcher` | Find target words in a transcript using word forms | Yes |
| `anki adapter` | Due cards, add notes, tags, connectivity check | No |
| `speech adapter` | `transcribe(audio)` and `speak(text)` behind one interface | No |
| `llm adapter` | `chat(messages, options)` for any OpenAI-compatible endpoint | No |

## Adapter interfaces

```ts
interface SpeechAdapter {
  id: "browser" | "mistral";
  startListening(opts: { lang: "de-DE" }): Promise<ListenHandle>; // returns raw transcript + timings
  speak(text: string, opts: { lang: "de-DE" }): Promise<{ startedAtMs: number; endedAtMs: number }>;
}

interface LlmAdapter {
  chat(input: { messages: ChatMessage[]; temperature?: number; maxTokens?: number }): Promise<{
    text: string;
    usage?: { inputTokens: number; outputTokens: number };
    latencyMs: number;
  }>;
}

interface AnkiAdapter {
  ping(): Promise<boolean>;
  dueCards(deck: string): Promise<VocabCard[]>;
  addMistakeCard(m: Mistake): Promise<{ noteId: number }>;
  tagNotes(noteIds: number[], tag: string): Promise<void>;
}
```

Browser speech runs in the browser, so its adapter lives in client code and talks to the server only through the turn API. Mistral speech is called from the server.

## Turn flow (speaking)

1. The browser uses dictation to fill the editor. On submission it posts the final wording, request ID and optional speaking measurements to `POST /api/sessions/:id/turns`.
2. Server stores the learner turn with the exact submitted text.
3. Server loads the saved session limits, builds the reply prompt and calls the conversation model. A separate decision model judges the learner turn at the same time.
4. Checker tests the reply. On failure: one retry with the offending words named. Still failing: use it and mark the turn. A failed decision call keeps that reply and adds no goals.
5. Server stores the partner turn and returns text plus an optional hint for the learner's previous line.
6. Browser speaks the reply and reports speech delay.

The current turn endpoint accepts the same validated request in both modes. JSON clients receive `{ turn }`. With `Accept: text/event-stream`, the AI SDK transport receives transient `data-draft` deltas (null resets the draft) and a final text message identified by the persisted partner index. The checker may restore the first candidate after retry. Only the committed message triggers voice playback. Failures after streaming starts send a typed `data-failure` followed by a stream error. Refresh reads the saved transcript and retry uses the same request ID.

The server requests streaming only for interactive turns. It validates provider SSE chunks and accepts complete JSON responses from compatible endpoints. A truncated stream without a finish marker fails without committing partial text.

Target budget for steps 1 to 6 is measured, not assumed. Store per-stage latency on every turn and look at the numbers before optimising.

## Hints during the conversation

After step 3, a separate tiny check may flag one obvious mistake in the learner's last line (for example article gender against a known lemma) using deterministic rules with no extra model call. Hints never block the reply and are optional (`liveHints`). Keep them to one line.

## Error states the UI must show

- Anki not reachable: banner, fall back to cached due words.
- Speech provider failed: offer typed input for that turn.
- Model failed or timed out: offer "try again", never lose the learner's turn.
- Invalid selected lesson or level profile: show a clear error and preserve the selected inputs.

## Provider configuration

Expose independent model, STT and TTS settings in onboarding and admin. Each supports a selected hosted adapter and API key or a compatible service URL, with adapter-specific options such as model or voice. A URL still uses a known adapter protocol. Run a small test from the environment that will call the service. Test the model with a short German prompt, STT with a short learner-recorded clip, and TTS with a fixed German phrase. Report success, latency and actionable errors. Show a masked or configured indicator after saving a key.

Varlock validates deployment settings such as the database URL, optional provider defaults and configuration encryption key. Store admin-entered credentials encrypted at rest with a server-managed key kept outside Postgres. Never return credential values or include them, the test sample or learner transcripts in diagnostic logs. Use the same endpoint checks for test and production calls. A protected Vercel deployment accepts supported hosted providers and explicitly approved remote origins. Block loopback, private, link-local and metadata destinations and validate redirects or disable them. Local development can use explicitly approved host endpoints. For a service on the learner’s laptop, run the app locally or use an intentionally reachable private endpoint.

The conversation-model override uses a stable, deployment-specific `MODEL_SETTINGS_ID`. Its credential is encrypted with AES-256-GCM using `MODEL_SETTINGS_ENCRYPTION_KEY`, kept in the environment. The ciphertext is authenticated against the deployment ID, adapter and exact endpoint. OpenRouter has a fixed endpoint. A compatible endpoint is set by the deployment operator through `MODEL_BASE_URL`. Deployment defaults take effect when the override is cleared. The public network policy requires HTTPS and validates addresses returned to the network connection. Single-profile development uses the local network policy for Ollama. Vercel always uses the public policy. Hosted mode uses Auth.js Google sign-in by default locally and online. Use the Google subject as learner identity and accept any Google account with an email. Scope the settings ID and credential binding to both deployment and learner. Ignore environment model credentials and compatible endpoints in hosted mode. See [private beta](private-beta.md).

OpenRouter test and save requests must match the IDs and reasoning levels in `src/lib/settings/model-options.ts`. Check a short greeting and structured goal response before writing. When the report model differs from the goal model, also test the report schema on a synthetic input. Check the original settings revision on the write. Key removal and reset make no provider calls. Existing saved settings remain active until replaced. The form proposes the recommended preset for a retired choice.

Migration `0013_report_model` adds a nullable model ID. Previous settings with a null ID keep using the conversation model for reports and rechecks. New OpenRouter settings use the selected report model for both. One report call generates corrections and memory together. The memory classification schema uses a single nullable enum to avoid nested unions in the provider request.

Session routes resolve the learner in server code and scope reads and writes to that profile. Private mode resolves the existing `local` profile. Future account integration can map an authenticated account to that profile and add admin authorization for shared provider settings.

## Deployment and history

Local development and production share Neon, the settings namespace and the key used for provider credential encryption. The Users dashboard is server-authorized separately from learner routes. See [account activity](private-beta.md#users-dashboard).

Store transcripts and corrections. Keep audio ephemeral by default. Send audio or text only to the configured provider for its specific task. Future multi-user access requires identity and data ownership checks on every route accessing saved sessions or credentials.

## Speaking measurements

Apply migration `0008_speaking_metrics` before deploying. It leaves historical rows null. The server timestamps both speakers at insertion. A retry reuses the saved learner row. The original `sent_text` survives later transcript corrections to `text`. Transcript deletion removes the turn rows, including raw dictation. Audio is never stored.

The browser sends accepted final recognition takes with the submitted draft. Clearing the editor discards draft measurements. Raw text concatenates takes in capture order without inserting separators or trimming. Edit distance counts Unicode code point insertions, deletions and substitutions, including whitespace. Confidence averages available final results within each take and then averages scored takes. A manual edit and dictation together count as mixed.

Speaking time sums recognition start-to-end intervals, including any silence during recording. Typing time sums gaps between consecutive editor changes up to three seconds, pausing for recording. A single paste contributes zero. Session active time sums submitted turn activity at close and stays null if any learner turn lacks timing. Wall time remains the difference between session start and end. Free chat runs from the first confirmed farewell to close. Immediate closure records zero and no confirmed farewell leaves it null.

Response latency uses the latest completed playback of the preceding partner reply before first input. Unavailable or negative intervals remain null. Hint tier 0 means no help and 1 means a successful simplification of the latest reply. Tiers 2 and 3 are reserved. The existing report call returns learner indices in `englishFallbackTurns`. An empty list marks all reviewed learner turns false. Missing analysis or an omitted field leaves the flag unknown. Models receive only transcript wording.

## Model usage

Migration `0010_model_usage` adds per-learner usage for /usage. Old /metrics links redirect to /usage. Each model response with token counts contributes once, including retries, streamed replies and Settings tests. The last cumulative stream usage wins. A separate write after the reservation transaction keeps failures independent of practice. No prompts, transcripts, keys or endpoint URLs are included. Usage survives transcript deletion.

The page groups by Berlin calendar day, configured model and operation over 7, 30 or 90 days. Provider uses the OpenRouter model namespace or a generic compatible endpoint label. Chat replies, goal checks, simplifications, session reports, correction rechecks and model tests are separate operations. Feedback, corrections and memory extraction share one report call. Cache hits are a subset of input. Missing usage is never estimated. Historical sessions have no backfill.

Migration `0011_usage_details` adds optional session links and request metadata. Each server generation gets a fresh UUID shared by the reply and goal check. Each operation counts attempts from one, including internal retries. A unique index on learner, request, operation and attempt makes repeated inserts idempotent. A new generation after an interrupted turn gets a fresh UUID. Session deletion clears the foreign key. Settings tests have no session.

Duration measures elapsed milliseconds through response consumption, excluding the usage insert. The configured model and the model ID returned by the endpoint are separate. Reasoning tokens are already part of completion counts. Only OpenRouter's reported cost is stored as decimal USD. Other compatible endpoints have no assumed currency. Missing details and historical fields remain null. Usage defaults to 30 days grouped by task. Total tokens are input plus output, with cached input counted once. The smoothed daily curve passes through each recorded total without overshooting. Expand a task or model to inspect counts and timing for its component models or tasks. The development-only /usage/preview route renders synthetic usage without writing any records.

## Sentry monitoring

Sentry groups model test issues by failure code, task and reason. A title such as `MODEL_TEST_FAILED (goals, credits)` identifies the failed check. For `MODEL_TEST_FAILED` and `MODEL_TEST_EMPTY`, inspect `modelReason` and `modelRole` in Issues or Logs. `status` describes the app response. `providerStatus` carries a numeric upstream error code when available. For example, a 502 from the app can carry 402 for insufficient credits, 401 for a rejected key or 429 for rate limiting. A generation stopped by the token budget has reason `token_limit`. An empty result and a malformed response have separate reasons. Only catalogued OpenRouter IDs can appear as `modelId`. Keep arbitrary provider strings, response bodies, keys and account identifiers out of diagnostics.

Set NEXT_PUBLIC_SENTRY_DSN in .env.local or in the Vercel environment before building.
Without it, the browser and server skip SDK initialization. Use a public project DSN,
never an auth token. The Vercel environment and Git commit identify deployments.
Development samples every trace. Production and preview sample 10% of traces.
Errors are independent of trace sampling.

For readable production stacks set SENTRY_ORG and SENTRY_PROJECT to the Sentry
slugs and add SENTRY_AUTH_TOKEN as a sensitive build secret in Vercel. Redeploy
after changing these settings. The build uploads source maps only with a token
and removes generated client maps. Keep the token out of source control.

Check Issues for unhandled failures and caught server failures. In Logs, search
for "Turn stream failed" or "Practice request failed" and inspect status and
application code. Request and stream completion logs include durationMs.
Speech recognition failures carry no recording or transcript. Trace spans keep
operation categories and timing, dropping SQL, URLs and input. Exceptions keep stack locations and replace free-form messages. Caught failures
also retain an allowlisted operation, HTTP status, failure code, and safe PostgreSQL
SQLSTATE or network error code when present in the cause chain. Learning failures
retain their stage and allowlisted numeric counts. No SQL, request bodies, learner
text, or raw provider messages are sent. Console forwarding, breadcrumbs
and Session Replay are intentionally omitted to protect learner content.

### Structured model requests

OpenRouter goal checks and reports use the Vercel AI SDK with an OpenAI-compatible provider and a task-specific JSON schema. The SDK retry count is zero. Only the decision caller retries malformed output once. Report validation can salvage individual grounded findings without issuing another report request. Spoken replies retain the streaming adapter. Custom compatible endpoints continue using their existing JSON contract. Public requests use the fetch implementation and DNS-checking dispatcher from the same Undici version, with redirects disabled.
