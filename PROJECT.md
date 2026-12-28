# Sprechklar

Sprechklar helps people practise speaking German at their self-selected CEFR level, A1 through B1. The learner can start with as little context as their level, or bring a lesson, situation, topic, conversation partner and vocabulary they want to recall. The same app runs locally and in a private hosted deployment. The [app](docs/private-beta.md) supports Google accounts locally and online with separate histories and model keys. The practice flow should make sense to a first-time learner with no deck, preferred topic or workplace goal.

The goal is confidence with limited vocabulary. Highlight everyday tasks learners accomplish with simple sentences, then offer one useful next step. Prioritise expressions learners can reuse in many situations. Catalogue completion is optional.

## Ways to start

| Context the learner brings | What they can start |
| --- | --- |
| Level only | Pick a suggested scenario, topic or conversation partner and start speaking. Suggestions span useful everyday situations and other interests. |
| A lesson or situation | Practise a CEFR can-do goal with a partner who plays the other side of the situation. |
| A topic | Enter any topic and go straight into an open conversation at the chosen level. |
| A conversation partner | Pick an everyday role, such as a waiter or bank clerk, or a fictional, real or historical persona for a topic. Present personas as simulations. Use curated descriptions to guide role-play and avoid inventing biographical facts. |
| Vocabulary to recall | Add words manually or select them from a connected Anki deck. This can be combined with any way to start. |

These are combinations of context within one speaking loop. The first release uses 24 chapters each at A1, A2 and B1 and a curated mix of everyday roles and character-led conversations. Open practice supports A1–B1. Additional lessons can be added as the owner provides them.

## What makes a session work

- **Stay in character and at the learner’s level.** A session fixes the level, mode, topic or situation, roles and language constraints before the first turn. A CEFR level profile provides vocabulary and grammar guidance. A lesson can narrow that guidance further. The partner should react to what the learner actually says.
- **Make corrections worth revisiting.** Ground corrections in the message the learner sent. Use original dictation only for speaking metrics. Give learners a full report plus optional brief live hints. Treat probable recognition errors as uncertain.
- **Practise active recall when requested.** Create a natural opening to use a target without immediately saying it for the learner. Distinguish independent use of a valid form or phrase, prompted repetition, use needing a correction and a target the learner did not use. Zero targets is a normal session.
- **Show progress over time.** Use saved session results to show practice activity, repeated successes and a focus for the next conversation.
- **Prefer useful language.** Give the learner reusable expressions for the chosen situation or topic. Let the lesson and learner’s interests guide which expressions are useful.

## Where to look

- `DECISIONS.md` records agreed product and deployment choices plus open decisions.
- `build-plan.md` defines the proposed release scope, implementation order and acceptance checks.
- `docs/pages.md` describes entry points, onboarding and the report.
- `docs/progress.md` defines session processing, learner metrics and next-practice suggestions.
- `docs/session-and-prompts.md` describes session construction, level control, role-play and analysis.
- [Conversation design](docs/conversation-design.md) captures the A1 review principles for writing and checking future scenarios.
- `docs/architecture.md` and `docs/data-model.md` cover services, persistence and history.
- `docs/vocabulary-sync.md` covers optional deck input, matching and Anki exports.
