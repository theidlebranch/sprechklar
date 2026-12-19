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

1. The browser uses dictation to fill the editor. On submission it posts only the final wording and request ID to `POST /api/sessions/:id/turns`.
2. Server stores the learner turn with the exact submitted text.
3. Server loads the saved session limits, builds the reply prompt and calls the conversation model. A separate cheap decision model judges the learner turn at the same time.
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

Varlock validates deployment settings such as the database URL, optional provider defaults and configuration encryption key. Store admin-entered credentials encrypted at rest with a server-managed key kept outside Postgres. Never return credential values or include them, the test sample or learner transcripts in diagnostic logs. Use the same endpoint checks for test and production calls. A protected Vercel deployment accepts supported hosted providers and explicitly approved remote origins. Block loopback, private, link-local and metadata destinations and validate redirects or disable them. Local Compose can use explicitly approved host endpoints. For a service on the learner’s laptop, run the app locally or use an intentionally reachable private endpoint.

The conversation-model override uses a stable, deployment-specific `MODEL_SETTINGS_ID`. Its credential is encrypted with AES-256-GCM using `MODEL_SETTINGS_ENCRYPTION_KEY`, kept in the environment. The ciphertext is authenticated against the deployment ID, adapter and exact endpoint. OpenRouter has a fixed endpoint. A compatible endpoint is set by the deployment operator through `MODEL_BASE_URL`. Deployment defaults take effect when the override is cleared. The public network policy requires HTTPS and validates addresses returned to the network connection. Compose uses the local network policy for Ollama. Vercel always uses the public policy. Hosted mode uses Auth.js Google sign-in by default locally and online. Use the Google subject as learner identity and accept any Google account with an email. Scope the settings ID and credential binding to both deployment and learner. Ignore environment model credentials and compatible endpoints in hosted mode. See [private beta](private-beta.md). Compose stays on loopback.

Session routes resolve the learner in server code and scope reads and writes to that profile. Private mode resolves the existing `local` profile. Future account integration can map an authenticated account to that profile and add admin authorization for shared provider settings.

## Deployment and history

Compose runs Next.js and Postgres as separate services. Publish the app to localhost and keep Postgres on the Compose network. Start by testing the host address from inside the app container for AnkiConnect and local services. Vercel uses Neon and deployment authentication. Local and hosted instances can use one dedicated data store if the learner opts into shared history. An instance-local setting controls which providers and Anki integration it can reach. If history is shared, scope endpoint settings, credentials and provider-test status to the deployment so settings for the Mac never become usable in Vercel.

Store transcripts and corrections. Keep audio ephemeral by default. Send audio or text only to the configured provider for its specific task. Future multi-user access requires identity and data ownership checks on every route accessing saved sessions or credentials.
