# Product and technical decisions

## Agreed

| Topic | Decision |
| --- | --- |
| Audience | Build the practice experience for German learners in general. Use Google sign-in locally and on Vercel with Neon, open access for Google accounts with an email and individual OpenRouter keys. |
| Pricing | Make the app usable by others over time. Pricing and feature tiers are outside the current product scope. |
| Levels | Learner chooses A1–B1. Use reusable CEFR profiles for open practice and add lesson-specific limits when a curated lesson is selected. The curated catalogue has 24 chapters each at A1, A2 and B1. Open practice covers A1–B1. |
| Conversation context | Support level-only suggestions, CEFR lessons and situations, learner-written topics, and role-play with fictional, real or historical personas. Context inputs can be combined. Start with a curated mix of everyday roles and fictional, real and historical personas. |
| Interface | Use a warm light and dark palette, the system preference by default, locally served fonts and shared UI SDK controls. Lead with one conversation and keep the full catalogue available. See [Interface](docs/interface.md). |
| Vocabulary | Optional for every session. Accept manual targets and, where connected, targets from Anki. Create natural opportunities to recall the expressions. Measure independent use, repetition, use needing correction and non-use. |
| Corrections | Base feedback and counts on the submitted message, including any edits. Retain final recognition alongside submitted turns only for speaking metrics. Delete both with the transcript. Show corrections beneath the corresponding submitted message. Provide a full post-session report and optional brief live hints. Use explicit confirmation for Anki exports and keep uncertain speech findings out of exported mistake cards. |
| Provider setup | Configure the conversation model, speech-to-text and text-to-speech independently. Each supports a hosted provider with an API key or a compatible endpoint URL. Put settings in onboarding or admin, with a test request for each service. |
| Hosted language models | Recommend DeepSeek V4.1 Flash 1214 for replies and the shared corrections and memory report, and Kimi K3.2 Flash for goals. Keep independent task menus and test before saving. See the [German comparison](docs/session-and-prompts.md#openrouter-comparison-on-2026-12-31). |
| Deployment | One Next.js app. Next.js runs locally and on Vercel with one shared Neon database. Use one Drizzle/Postgres schema and migration set. |
| Configuration | Use Varlock for deployment-time configuration, validation and sensitivity metadata. Keep deployment secrets in Vercel or inject them at container start. Keep credentials entered through the app in server-only storage, separate from deployment configuration. |
| Anki | Live AnkiConnect is an optional local integration. Anki owns review schedules. Hosted practice starts with manual or zero targets until a desktop connection is justified. |
| Progress | Process completed sessions into per-learner analytics in a separate record linked to the session. Let the learner delete a transcript while retaining numeric activity. See `docs/progress.md`. |
| Next practice | The **Try next** card opens an editable draft with the suggested focus. A session started directly from Today begins without that focus. |
| Feedback disputes | Apply inaccurate-transcript flags and correction dismissals immediately. Run a targeted model recheck only when the learner requests it. |
| History | Prefer shared local and hosted history if both can use the same database with little extra work and the learner chooses that setup. Separate histories are acceptable if automatic sharing would require synchronisation logic. |

## Proposed release defaults

- Test the entry points with a mix of lessons, suggested topics and conversation partners. Consider lightweight portraits where they make partners easier to choose.
- Start provider setup with one supported hosted adapter and one documented URL-compatible option per service. Use small test payloads and show status without returning the credentials.
- Use deterministic counts and an evidence-checked model analysis. Compare the learner with their own comparable sessions by default. See `docs/progress.md`.
- In the private hosted deployment, use deployment authentication for access. Design persistence so that future multi-user access can isolate learner data before a public release.

## Open

- Which real or historical people and fictional personas should be in the first curated list?
- Should transcripts have an optional automatic retention period?
- How much context should onboarding ask for before its first test conversation, and should provider checks be skippable when speech is unavailable?
- Which hosted and URL-based providers should ship first? Select them from German role-play, transcript accuracy and latency tests.
