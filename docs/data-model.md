# Data model

Target design. The existing schemas predate open-practice context and provider setup. The Zod schemas in `src/lib/schemas/` define the current scaffold. Before implementing a feature below, update its schemas and examples together.

| Entity | Lives in | Written by | Used for |
| --- | --- | --- | --- |
| Curriculum unit | `curriculum/**/*.json`, read-only at runtime | Author, with LLM help and review | What a level contains |
| Vocabulary card | Anki (source of truth), cached copy in Postgres | Anki | Due words, known words, word level and theme |
| Learner profile | Postgres (one row per learner) | Author via settings and progress | Level, unit progress, preferences |
| Session spec | Postgres | Session builder | The level contract for one session |
| Turn | Postgres | Conversation loop | Submitted or partner text, checks, delays |
| Mistake | Postgres | Hints and post-session analysis | Mistake log, Anki mistake cards, next session spec |

## Curriculum unit

```json
{
  "id": "a2-u07-restaurant",
  "level": "A2",
  "title": "At the restaurant",
  "canDo": "Order food and drinks and ask for the bill politely",
  "grammar": ["modal verbs (möchten, können)", "Akkusativ with ein/kein"],
  "notYet": ["Konjunktiv II beyond möchten", "Passiv"],
  "vocabThemes": ["food", "drinks", "prices"],
  "scenarios": [
    { "id": "cafe-order", "title": "Café order", "partnerRole": "waiter", "learnerRole": "guest",
      "cast": [
        { "name": "You", "role": "guest", "part": "you" },
        { "name": "Alex", "role": "waiter", "part": "partner" }
      ] }
  ],
  "limits": { "maxSentenceWords": 10, "unknownWordBudget": 2 },
  "sources": ["CEFR A2 can-do statements"]
}
```

Rules:
- `id` is `<level>-u<NN>-<slug>`, lowercase, and unique across all files.
- `notYet` is as important as `grammar`: it tells the prompt what to avoid.
- `limits` are per unit; stretch mode adds to `unknownWordBudget` (default +2).
- Sources name where the content idea came from. Do not paste copyrighted text.
- Optional `cast` names the learner (`you`), the person who replies (`partner`), and anyone else in the room (`present`). Exactly one `you` and one `partner`, with unique names. Every A1 and A2 scenario includes a cast. A lesson without one uses You and Alex.

## Vocabulary card (normalised view of an Anki note)

```json
{
  "source": "anki",
  "externalId": "1503840000123",
  "lemma": "die Rechnung",
  "forms": ["rechnung", "rechnungen"],
  "translation": "bill, invoice",
  "level": "A2",
  "theme": "prices",
  "dueToday": true,
  "usedInApp": { "correct": 3, "missed": 1, "lastSeen": "2026-12-05" }
}
```

- `forms` holds normalised word forms used for matching and for the unknown-word check. They are generated once at import (model-assisted, then cached) and never invented at runtime.
- `usedInApp` is our own counter. It never changes Anki review dates.
- `lemma` includes the article for nouns, as taught.

## Learner profile

```json
{
  "level": "A2",
  "unitProgress": { "a2-u06-shopping": "done", "a2-u07-restaurant": "in_progress" },
  "interests": ["software", "cooking"],
  "settings": {
    "stretch": false,
    "timerSeconds": null,
    "liveHints": true,
    "feedbackLanguage": "en",
    "stt": "browser",
    "tts": "browser",
    "ankiDeck": "German",
    "mistakeDeck": "German Trainer Mistakes"
  }
}
```

## Session spec (the level contract)

```json
{
  "sessionId": "s_0142",
  "createdAt": "2026-12-08T11:30:00.000Z",
  "unit": "a2-u07-restaurant",
  "scenario": "cafe-order",
  "mode": "speaking",
  "targetWords": ["die Rechnung", "bestellen", "bezahlen"],
  "weakGrammar": "article-gender",
  "limits": { "maxSentenceWords": 10, "unknownWordBudget": 2 }
}
```

## Turn

```json
[
  {
    "sessionId": "s_0142",
    "index": 3,
    "speaker": "partner",
    "text": "Möchten Sie noch etwas trinken?",
    "check": { "longestSentence": 5, "unknownWords": [], "passed": true, "regenerations": 0 }
  },
  {
    "sessionId": "s_0142",
    "index": 4,
    "speaker": "learner",
    "text": "ich möchte eine wasser bitte",
    "latencyMs": { "stt": 450, "llm": 700, "tts": 300 }
  }
]
```

## Mistake

```json
{
  "sessionId": "s_0142",
  "turnIndex": 4,
  "said": "ich möchte eine Wasser",
  "better": "ich möchte ein Wasser",
  "category": "article-gender",
  "explanation": "Wasser is neuter: das Wasser, ein Wasser",
  "lemma": "das Wasser",
  "origin": "analysis",
  "ankiNoteId": null
}
```

- `category` is one of: `article-gender`, `verb-position`, `case`, `word-order`, `vocabulary`, `pronunciation-guess`.
- `origin` is `hint` (created live), `analysis` (created after the session) or `merged`.
- `ankiNoteId` is filled once the mistake became an Anki card, so it is never added twice.

## Fields to add before implementation

- **Session context.** Store the selected level, whether the learner started from a suggestion, lesson, topic or persona, and the resolved topic, roles and constraints. Unit and scenario IDs are optional. Keep the resolved persona description and constraints stable for the whole session.
- **Targets and evidence.** Store the selected expression, forms and source identity when available. Per target, record the learner turn, matched form or phrase, any nearby partner cue, and evidence-backed usage class. Use an explicit no-use result for targets with no evidence.
- **Provider configuration.** Keep it separate from the learner profile and scoped to the deployment. Store adapter IDs, compatible URLs, selected model or voice and encrypted references or ciphertext for credentials. Keep Test status separate from the secret. Persona and CEFR profile data can start as reviewed configuration.
- **Session analytics.** Store one versioned analytics record per session in `session_analytics`, with a unique foreign key to `sessions.id`. Keep numeric aggregates apart from submitted turns and text-backed findings. Keep any token sets used for range-wide word counts in deletable transcript-derived storage. Store dispute state and report revision so retries can respect feedback and transcript deletion. See `progress.md`.
- **History ownership.** Associate persistent sessions with a stable learner identity even in the private MVP. The same personal database can serve local and hosted instances. Defer cross-database merge and deletion semantics.

The legacy examples above show the existing scaffold shape. Update the Zod definitions before implementing the new fields.

## Postgres tables (first cut)

| Table | Key columns |
| --- | --- |
| `profile` | `id` (always 1), `json` |
| `sessions` | `id`, `learner_id`, `spec_json`, `started_at`, `ended_at`, `transcript_deleted_at` |
| `session_analytics` | `session_id` (unique foreign key to `sessions.id`, cascade on session deletion), versioned metrics with optional recall, analysis, learner feedback, revision, status and lease. Transcript deletion keeps numeric metrics and clears all text-backed fields. |
| `turns` | `session_id`, `idx`, `speaker`, `text` (submitted learner message or partner reply), transcript dispute status, `check_json`, `latency_json` |
| `mistakes` | `id`, `session_id`, `turn_idx`, `said`, `better`, `category`, `explanation`, `lemma`, `origin`, `anki_note_id` |
| `cards_cache` | `external_id`, `json`, `fetched_at` |

Keep JSON columns validated through the schemas on read and write.
