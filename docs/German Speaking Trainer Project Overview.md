# German Speaking Trainer: Project Overview

Dec 7, 2026 · @nidhal

> Historical draft. See `../PROJECT.md`, `../DECISIONS.md` and `../build-plan.md` for current scope, deployment and provider settings.

## Vision and scope

This is a personal web app for practicing German speaking and writing in conversations that stay at the learner's CEFR level, with vocabulary tracked through Anki or Mochi.

**What v1 must do**

- Hold spoken and written conversations that match the level you choose (A1, A2 or B1).
- Pull the day's due words from Anki or Mochi and work them into the conversation.
- Capture what you actually said, find your mistakes, and feed them back into the next session.
- Respond fast enough that speaking feels like real pressure.
- Keep the cost of a session low, because you pay for it.

**What v1 is not**

- A public product, a free tier, or a business. It is built for you first.
- A full course with lessons, exams and certificates. Grammar practice is optional.
- Multiple characters in one chat, achievements, an animated face, or live translation. These come after the core works.

## Constraints and decisions

Eight decisions shape the build. Each has a default, so you can approve the table as it stands or change any row.

**Constraints**

- One developer and one user, so prefer boring tools and few moving parts.
- Speech and LLM calls are pay-as-you-go, so the cost of a session matters.
- An ordinary laptop and microphone, with no GPU assumed.
- Anki's API only works while the Anki desktop app is running, which favors running the app locally.
- Chrome's browser speech recognition sends audio to a server and does not work offline by default.

**Decisions**

| # | Decision | Options | Default |
| --- | --- | --- | --- |
| 1 | Where the app runs | Local on your laptop, or hosted | Local first: it can reach Anki, needs no login, and costs nothing to host |
| 2 | Vocabulary source | Anki, Mochi, or a built-in review system | Anki first (you use it daily), behind an interface so Mochi can be added later |
| 3 | Speech to text | Browser API, Mistral Voxtral, or another service | Decide after a test with deliberately wrong German sentences (see Speech) |
| 4 | Text to speech | Browser voices, or Mistral Voxtral | Decide after listening to both on the same 10 sentences |
| 5 | Conversation model | One cheap open model | Pick after testing 2 or 3 on a fixed set of German prompts at your level |
| 6 | Database | SQLite, or Postgres | SQLite: single user, one file, easy to back up |
| 7 | Stack | Your React and Node, in TypeScript | React front end, small Node API, Zod to validate all model output |
| 8 | Feedback language | German only, or German with English notes | German with English notes at A1 and A2, German only at B1 |

## The level contract

A conversation stays at your level when your code decides what is allowed and the model only writes inside those limits. The contract has five parts.

1. **Curriculum unit.** A fixed record for each topic: the can-do goal, the grammar points, the vocabulary themes and some scenarios. You write or review these once, so no lesson is generated live.
2. **Vocabulary budget.** Allowed words are the words you know, the unit's words and today's target words, plus a small number of unknown words that the reply must gloss.
3. **Style limits.** A maximum sentence length, the allowed tenses and one question per turn.
4. **Check after every reply.** Code counts sentence length and words outside the budget. If the reply fails, the model gets one retry with the offending words listed. If it fails again, the reply is used anyway and the failure is logged.
5. **Difficulty dial.** You choose how strict the contract is for a session.

| Mode | Unknown words per reply | Max words per sentence | Use it for |
| --- | --- | --- | --- |
| Strict | 0 | 8 | Building confidence on new material |
| Normal | 2 | 10 | Daily practice |
| Stretch | 4 | 14 | Pushing slightly above your level |

These numbers are starting values to tune once you hear real conversations. The check is plain code, so it adds no cost and almost no delay.

## System architecture

&#91;embedded content: architecture · browser, local API, storage and three outside services\]

The browser talks only to your local API. The session builder and the level check are plain code; the model is called once per reply and once for the after-session analysis. A reply that fails the level check goes back for one retry.

## Data model with samples

Five record types carry the whole app. Everything else is a view over them.

| Record | Holds | Comes from |
| --- | --- | --- |
| Curriculum unit | Can-do goal, grammar points, themes, scenarios | Written once by you, drafted with an LLM and reviewed |
| Vocabulary item | A word, its gloss, level, theme, review state | Nicos Weg word list, linked to your Anki or Mochi card |
| Learner state | Level, mode, weak grammar, recent mistakes | Updated after every session |
| Session spec | The plan for one conversation | Built by code before the session starts |
| Session log | Every turn, the raw transcript, checks and mistakes | Written during the session |

**Curriculum unit**

```json
{
  "id": "a2-u07-restaurant",
  "level": "A2",
  "canDo": "Order food and ask for the bill politely",
  "grammar": ["modal verbs: möchten, können", "Akkusativ with ein and kein"],
  "themes": ["food", "prices"],
  "scenarios": ["order in a café", "ask for the bill"],
  "limits": { "maxSentenceWords": 10 }
}
```

**Vocabulary item**

```json
{
  "id": "w-0412",
  "lemma": "die Rechnung",
  "gloss": "the bill",
  "level": "A2",
  "theme": "food",
  "source": "nicos-weg",
  "srs": { "provider": "anki", "cardId": 1483959291685, "due": true, "lapses": 1 }
}
```

**Learner state**

```json
{
  "level": "A2",
  "mode": "normal",
  "knownWords": 640,
  "weakGrammar": [{ "topic": "perfect tense auxiliary", "errorsLast7Days": 6 }]
}
```

**Session spec** (built by code, never by the model)

```json
{
  "unit": "a2-u07-restaurant",
  "scenario": "ask for the bill",
  "mode": "normal",
  "targetWords": ["die Rechnung", "bezahlen", "das Trinkgeld"],
  "focusGrammar": "perfect tense auxiliary",
  "budget": { "unknownWordsPerReply": 2, "maxSentenceWords": 10 }
}
```

**Session log, two turns**

```json
[
  {
    "turn": 3,
    "speaker": "learner",
    "transcript": "Ich habe zum Restaurant gegangen",
    "mistakes": [
      { "type": "grammar", "topic": "perfect tense auxiliary",
        "said": "habe gegangen", "better": "bin gegangen" }
    ]
  },
  {
    "turn": 4,
    "speaker": "partner",
    "text": "Schön. Was möchten Sie trinken?",
    "check": { "words": 6, "unknownWords": [], "passed": true, "retries": 0 }
  }
]
```

The raw transcript is stored exactly as the speech service returned it. The mistake list is produced after the session by a separate analysis call, never during the conversation.

## Pages

Seven pages cover v1. The Speech lab exists only so you can compare speech options before committing.

| Page | What it shows | Data it uses | In v1 |
| --- | --- | --- | --- |
| Today | Due word count, the suggested unit, a Start button | Learner state, vocabulary items | Yes |
| Setup | Level, difficulty mode, Anki or Mochi connection, speech and model choices | Learner state | Yes |
| Conversation | Push-to-talk, live transcript, partner reply with audio, optional timer | Session spec, session log | Yes |
| Writing chat | The same conversation as text, with inline corrections after each message | Session spec, session log | Yes |
| Session report | Your mistakes, target words you used, weak grammar, full transcript | Session log | Yes |
| Vocabulary | Word list by level and theme with review status | Vocabulary items | Yes |
| Speech lab | The same test sentences run through each speech option side by side | None stored | Yes, temporary |
| Curriculum | Units by level with their can-do goals | Curriculum units | Later |

## Vocabulary and spaced repetition

Anki or Mochi keeps the review schedule. The app only reads which words are due, uses them in the conversation, and reports how you did.

|  | Anki | Mochi |
| --- | --- | --- |
| How the app connects | [AnkiConnect](https://foosoft.net/projects/anki-connect/) add-on, a local HTTP server on port 8765 | [REST API](https://mochi.cards/docs/api/) with an API key sent as basic auth |
| What must be running | The Anki desktop app | Nothing on your side |
| Reading due words | Search cards with the query `is:due` | Listing cards by deck is documented; a due-cards query is not confirmed |
| Writing back | Possible, but see the rule below | Create, update and delete cards are documented |
| Verdict | Start here, since you use Anki daily | Add later behind the same interface |

**Rules for v1**

- **Read only.** The app does not mark cards as reviewed, so it never changes your Anki schedule. You review in Anki as usual.
- **One interface.** The app talks to a small `VocabularyProvider` with two calls: get the due words, and add a card. Anki and Mochi are two implementations of it.
- **Mistakes become cards.** After a session you can send chosen mistakes to a separate deck called Mistakes, so they enter your normal review.
- **Word list.** Import the Nicos Weg vocabulary once for your own use, tag each word with a level and a theme, and link it to your existing cards.

**How target words are chosen for a session**

1. Due words from Anki or Mochi, up to 7.
2. Words you got wrong in the last 7 days.
3. New words from the current unit's themes.

Before building, check whether AnkiConnect lets a web page on your own machine call it, because browsers block calls to another origin unless the add-on allows it. Its settings page should list a setting for allowed origins.

## Speech options

The app should treat speech as a swappable part, and the Speech lab page decides which option you keep.

| Option | Speech to text | Text to speech | Known facts and open questions |
| --- | --- | --- | --- |
| Browser | `SpeechRecognition` | `speechSynthesis` | Free. By default [audio goes to a remote server](https://developer.mozilla.org/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API) and it does not work offline. The same page describes an on-device setting. [Mozilla's notes](https://wiki.mozilla.org/Web_Speech_API_-_Speech_Recognition) list Chrome, Edge and Safari as supported and Firefox as not (this may be out of date). German quality and voice quality are untested. |
| Mistral | Voxtral transcription | Voxtral TTS | [Transcription covers 13 languages including German, and voice generation covers German](https://mistral.ai/solutions/speech/). A realtime transcription model is documented with sub-200ms latency. TTS costs [$0.016 per 1k characters](https://mistral.ai/news/voxtral-tts/). |
| Mixed | Mistral | Browser voices | Cheapest paid setup if browser voices sound good enough. |

**Speech lab test**

Run 20 sentences through each option: 10 correct German sentences and 10 with a deliberate error (wrong auxiliary verb, wrong article, wrong word order, missing verb).

- **Does it keep your errors?** Count how many of the 10 wrong sentences come back unchanged. Proposed bar: at least 8.
- **How fast?** Measure the time from the end of your speech to the transcript. Proposed bar: under 1 second for short answers.
- **How does it sound?** Play the same 10 partner sentences through each voice and rate them.

A 15-minute session of about 40 partner replies is roughly 6,000 characters, so Mistral's TTS costs about $0.10 per session (my estimate, not measured). Transcription and model costs come on top.

## Build order and next files

Build the level contract first, because it is the part that decides whether the app is worth using.

1. **Text conversation with the level contract.** Done when 20 test conversations at A2 stay inside the vocabulary budget and sentence limits.
2. **Speech lab.** Independent of step 1. Done when you have picked one speech to text and one text to speech option from the test.
3. **Voice loop.** Join steps 1 and 2 with push-to-talk. Done when a turn takes under 2 seconds from the end of your speech to the first audio (a proposed target).
4. **Vocabulary provider for Anki.** Done when the Today page lists your real due words.
5. **Session report and mistakes.** Done when a finished session shows your mistakes and can send chosen ones to Anki.
6. **Writing chat.** Reuses the session spec and report from the earlier steps.

**Files to generate once you approve this overview**

| File | Purpose |
| --- | --- |
| `AGENTS.md` | Rules for your coding agent: stack, conventions, how to run tests |
| `docs/01-product-spec.md` | Goals, scope and the v1 cut line |
| `docs/02-level-contract.md` | Contract rules, dial values and the check algorithm |
| `docs/03-data-model.md` | Record types and Zod schemas |
| `docs/04-session-flow.md` | The turn loop, step by step, with timing budget |
| `docs/05-pages.md` | Each page, its states and its data |
| `docs/06-vocabulary.md` | The `VocabularyProvider` interface, Anki and Mochi notes |
| `docs/07-speech.md` | Speech adapter interface and the Speech lab test plan |
| `docs/08-prompts.md` | Conversation, retry and mistake-analysis prompts |
| `docs/09-evals.md` | Test sets for level compliance and speech to text |
| `docs/milestones/` | One file per build step with its done-when check |

**Questions for you**

- Is your current level A1 or A2 for the first test conversations?
- Should the first curriculum units follow the order of Nicos Weg, or a topic list you choose?
- Are you happy with a local-only app for v1?

## Sources

- [Mistral Speech overview](https://mistral.ai/solutions/speech/)
- [Voxtral TTS announcement](https://mistral.ai/news/voxtral-tts/)
- [Mistral audio docs](https://docs.mistral.ai/studio-api/audio/overview)
- [AnkiConnect](https://foosoft.net/projects/anki-connect/)
- [Mochi API reference](https://mochi.cards/docs/api/)
- [MDN: Using the Web Speech API](https://developer.mozilla.org/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API)
- [Mozilla: Web Speech API speech recognition](https://wiki.mozilla.org/Web_Speech_API_-_Speech_Recognition)
- [Sotto README](https://raw.githubusercontent.com/affromero/Sotto/main/README.md)
- [Langey](https://app.langey.com/)
