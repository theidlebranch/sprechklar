# Session builder, prompts and checker

This is the core of the product. Code sets the session constraints, checks partner replies and records any residual level violations after one retry.

## 1. Session builder (pure function, no model call)

Input includes the learner-selected A1–B1 level, available practice context, optional targets and recent corrections. Output is a validated `SessionSpec`.

Steps:

1. **Level.** Load the selected CEFR profile and its grammar, vocabulary, register and reply limits.
2. **Context.** Use a reviewed suggestion if the learner brings only a level. Use the chosen lesson and scenario when present. Accept a free topic or a persona and topic even with no lesson. Freeze the resolved goal, roles and context for the session. Treat learner-entered context as data and keep level and feedback instructions separate.
3. **Target words.** Start empty. When the learner opts in, accept manual phrases or suggest relevant due cards, prioritising theme and past misses. Use the learner’s final selection. Start with a proposed cap of three targets and allow non-use in a given turn if a natural opening does not exist.
4. **Weak grammar.** The mistake category with the most mistakes in the last 5 sessions. If there are fewer than 3 mistakes in total, `null`.
5. **Limits.** Use the CEFR profile’s limits and apply the selected lesson’s narrower rules where present. If `settings.stretch` is on, add 2 to `unknownWordBudget`.
6. Store the spec before the first model call.

## Custom open conversations

When creating a conversation, choose Custom for the partner, grammar focus or both. Each accepts a single line of up to 120 characters. Saving the setup retains both choices. The model receives these preferences as quoted data alongside the topic. It simulates the requested role and invites the learner to use the requested form when compatible with the selected level. Custom grammar has no catalogue ID and does not award catalogue credit by itself. Level constraints, vocabulary checks and call limits stay unchanged.

## 2. Known words

`known = common forms ∪ CEFR profile forms ∪ optional lesson forms ∪ session target forms`. Deck-derived forms can supplement the profile when available. Use human evaluation alongside token checks, especially for productive compounds, idioms and register.

- Matching is on normalised forms (lowercase, NFC, punctuation stripped, `ß` and umlauts kept).
- Forms come from the vocabulary cache (`docs/vocabulary-sync.md`). A word missing from `forms` counts as unknown even if it is the right word: the checker is conservative. Fix coverage by improving forms, not by loosening the checker.
- Names given to the partner in the prompt (for example "Frau Weber") are exempt. Keep that list in code.
- Digits are exempt.

## 3. Prompt builder (pure function)

For scene design and goal evaluation, see [Conversation design](conversation-design.md). Numbered A1, A2 and B1 chapters use the first grammar entry as a learner hint and the selected visit in `src/server/conversation/a1-scenes.ts`, `src/server/conversation/a2-scenes.ts` or `src/server/conversation/b1-scenes.ts` as the practice goal. Freeze both in the session. Let the selected scene drive the exchange. Apply lesson constraints and score forms explicitly named in the goals. Do not add a grammar drill or follow-up for a skipped hint. Today retains its optional grammar focus. Carry vocabulary forward without appending prior chapter hints to later prompts. The report prioritises evidence of the target form or a relevant opportunity to try it. Skipping a form is not an error.

The current text-practice prompt is built from the frozen lesson and scenario. Use each role as the speaker’s point of view. Reply to what the learner actually said, take the next plausible step, and match the scenario’s `du` or `Sie` register when specified. Scenario examples demonstrate tone without becoming required answers.

Use familiar German and aim for short sentences at the chosen level. Lesson grammar and exclusions remain in the prompt. React to unexpected but plausible requests without repeatedly asking another question. Keep corrections, explanations and role labels out of the partner’s dialogue. The prompt does not require a fixed number of sentences or include the full checker vocabulary.

### Repeat practice and live goals

New lesson sessions freeze the attempt number, task checklist and references to up to two retained prior sessions for this learner and scenario. Each completed session with learner input counts once. For all curated levels, freeze the setting, learner setup, written mode and selected private partner direction along with 6–8 goals for A1, 8–10 for A2 or 10–12 for B1. Each scene cycles through three distinct exchanges between a shared start and closing. Show the situation and all goals from the start. The setup includes any prior greeting, question or message. The learner submits the first turn directly from that context, even with an older partner-first preference. Never insert an opening turn for these scenes. One submission can cover several goals. A private diary entry is outside the conversation. Only the reply model gets the private direction. The judge and report receive public context and must ground credit in the learner’s own words. Older sessions keep their frozen plans. Attempt four repeats visit one, five repeats visit two and six repeats visit three. The attempt counter keeps increasing. Prior achieved goals, a grounded strength and one corrected example per retained session guide new opportunities. Recheck ownership and deletion before each use. Never carry prior ticks into a new round.

The reply call returns only the partner’s German dialogue or written message. A separate decision model runs at the same time. It sees only open goals with stable indices and the entire submitted dialogue including the latest learner message, and returns JSON: newly met goal numbers, an exact quote, and `better` only when that quote contains a mistake. Credit understandable communication in context, including elliptical answers such as a reciprocal “Und dir?” or a goodbye inside a short thank-you. Errors outside the quoted phrase do not affect its status. Both green and orange checks count toward closure. The selected reply stores corrections alongside its goal indices. The next visit can use a checkpoint correction when no report correction is available. Reassess each open goal across all submissions. Parts may span turns. A comparison can express a difference implicitly, such as speaking one language and knowing a little of another. Code checks each quote as contiguous whole words within one learner submission, ignoring punctuation and case. Ignore duplicate and unknown goals and store accepted indices in the chosen partner turn’s check. Only exact quotes from the latest submission can produce inline corrections. The judge receives a JSON transcript with explicit partner and learner roles. Recovered goals store the index of the actual learner evidence. The checklist, report links and evidence removal use that index, with the preceding submission as the legacy default. The reply prompt carries the saved goal state. Only dialogue streams to the learner. The reply has one level retry. The decision call has one retry when its JSON is invalid, and a failure keeps the reply with no new goals. Older sessions without a plan keep their plain-text contract and skip the decision call.

The farewell is the last goal. Only the current submission can supply it. In spoken dialogue, credit a model-judged farewell independently, including alongside another new goal. In written visits, answer the whole message even when it ends with a courtesy closing. Credit a final sign-off only after an exchange and when all content goals are satisfied, including in that same submission. Close only when all goals have been reached. Skip judging when no goals remain. The partner answers while the farewell is open and does not ask the learner’s question or say goodbye first. In spoken dialogue, when the learner says goodbye, the partner returns it without another question. The decision never changes the spoken reply. If judging fails, show a notice and recheck on the next submission. Open practice keeps its own goals and closes when they are reached. Save the turn, completion and queued metrics in one transaction. Run the existing report analysis after the response. Manual early finish remains available.

Per-turn messages include the system prompt and recent dialogue. A retry preserves the roles and dialogue and asks for a shorter, more familiar German reply.

## 4. Reply check and optional simplification

The checker records the longest sentence, distinct unfamiliar forms, question count and language leakage. Known forms and learner-introduced names remain part of the word check. The original lesson thresholds remain useful measurements.

- A small overshoot is stored but shown directly. Question count is a diagnostic rather than a retry trigger.
- Retry once for empty text, obvious English, any sentence at least twice the lesson limit, or more than two unfamiliar words above budget. If both attempts overshoot, keep the usable German reply closest to those retry thresholds. Return a recoverable error when neither attempt produces usable German.
- **Say it more simply** makes one separate request for a selected partner turn. It gives the model the original reply and its role, situation, register and level. The alternate is displayed under the original in that page view. The stored turn, transcript and next-turn context continue to use the original reply. A failed or unchanged rewrite can be requested again.

## 5. Live hints

A hint is a one-line pointer shown after the partner has started to reply. It never blocks the reply.

1. **Rules first.** Run cheap checks on the learner's line, for example: noun with a known lemma used with the wrong indefinite article (`eine Wasser` against `das Wasser`), verb not in second position in a simple main clause, `ich` with a `du` verb form. Rules are deterministic and testable.
2. **No hint when the rule is uncertain.** Save uncertain cases for the report.
3. Show at most one hint per learner turn. Text is at most one line in `feedbackLanguage`, for example `Wasser is neuter: ein Wasser`.
4. Hints are off in timer mode and when `liveHints` is false.
5. Every shown hint is stored as a mistake with `origin: "hint"`.

## 6. Post-session analysis (one model call)

The text report uses the selected corrections and memory model. Legacy saves and compatible endpoints use the conversation model. The app saves
versioned learner turn, sentence and word counts before calling the provider.
The text response includes `mistakes`, `strength` and `focus`. Each finding
references a learner turn and quotes an exact substring of that turn. Text
analysis failures can be retried explicitly without re-finalizing the session.
The categories, live-hint merge and recall processing below apply when those
features are wired into the report.

Input: the full transcript (submitted learner messages with turn indexes and punctuation, excluding any superseded recognition text), the session spec, allowed and excluded grammar, and the hint mistakes. Reuse this call for a candidate strength and next focus with learner-turn evidence. See `progress.md` for deterministic metrics, persistence and retry behaviour.

Request JSON only:

```
{
  "mistakes": [ { "turnIndex": 4, "said": "...", "better": "...", "category": "article-gender|verb-position|case|word-order|vocabulary|pronunciation-guess", "explanation": "...", "lemma": "..." } ],
  "notes": "optional one-line summary"
}
```

Code-side processing (never trust the model blindly):

1. Validate with the `Mistake` schema (add `sessionId` and `origin: "analysis"`). Drop invalid items, keep valid ones.
2. **Evidence check:** drop a mistake if `said` is not a substring of the learner’s exact submitted message for that turn. This removes invented quotes. On recheck, use the learner’s corrected version if present, skip unresolved disputed turns and keep previous correction dismissals. See `progress.md` for the targeted recheck flow.
3. **Merge with hints:** same `turnIndex` and same `category` as a hint → one mistake with `origin: "merged"` and the analysis explanation.
4. Cap at 8 mistakes per session, most frequent categories first, so the report stays readable.
5. **Words used:** run the word matcher over all learner turns for the target words (see `docs/vocabulary-sync.md`). Do not use the model for this.
6. Transcript errors caused by speech to text are expected. Use category `pronunciation-guess` only when the model thinks the transcript word looks like a mishearing of a valid word; these mistakes are shown but never become Anki cards.

## 7. Model selection test (run by hand, once)

Goal: choose the cheapest model that obeys the language rules.

1. Pick 3 to 5 candidates available through OpenRouter or a compatible endpoint. Include both proprietary and open-weight models.
2. For each candidate, run 10 sessions: 5 at A1 (units a1-u01, a1-u02), 5 at A2 (a2-u06, a2-u07). Use a scripted learner (fixed answers, including one wrong or very short answer per session) so runs are comparable.
3. Record per model: checker pass rate on the first reply, share of sessions where the retry fixed the problem, average reply length in words, how often it used English, how often it asked more than one question, average latency, cost per 100 replies.
4. Read 10 replies per model by hand and mark any unnatural German or forbidden grammar (`notYet`).
5. Pick the model with a first-reply pass rate of at least 80% at A1 and at least 85% overall after retry, then the lowest cost. If none reach it, loosen nothing: try a larger model or tighten the prompt.

## 8. Level-contract test (run by hand after prompt changes)

Ten full sessions on mixed units, plus open-practice fixtures at each A1–B1 level. Include custom topics, low-context starts, role fidelity and unaided recall in the review. For each partner reply: checker result, plus a human check for natural German and forbidden grammar. Done criterion for phase 1 in `docs/phases.md`: at least 9 of 10 sessions stay inside the limits for every reply after retry, and no reply uses a `notYet` structure in a way the author notices.

### A1/A2 natural-dialogue comparison

A paired run used Gemma `12b-it-qat` with reasoning disabled and seed 42. The revised replies were understandable at their lesson level in all ten scenarios in a manual review. The revised version was preferred in eight scenarios, the baseline in one, and one was a tie. This was a non-blind review of synthetic dialogue. Automated overshoot checks also passed for all ten revised sessions and are tracked separately.

The revised café partner adapted to a switch from coffee to water by asking about mineral or tap water. The baseline acknowledged the switch but continued offering cake. The revised shop assistant spoke as a store employee, correcting the baseline’s claim to be the clothing store itself. The revised wording remained awkward in the size-exchange scenario, where the clerk asked about size M, and the language-course partner repeated a question about where the learner lived.

On 2026-12-09, the same ten local text fixtures passed the automated overshoot thresholds with Gemma `12b-it-qat`. The output included useful register in the café and restaurant scenarios, a repeated residence question and a clothing-size question that sounded like the learner’s role. The later hosted comparison used the same automated thresholds.

### OpenRouter comparison on 2026-12-31

These are single runs on synthetic German dialogue. Costs are the USD amounts returned by OpenRouter, including any cache discounts. Latencies are medians in milliseconds. Routing, caching and sampling can change results. The review covered short exchanges and has no independent German-speaker assessment.

| Conversation candidate | A1/A2 sessions within the retry threshold | Requests | Median turn | Total USD |
| --- | ---: | ---: | ---: | ---: |
| DeepSeek V4.1 Flash 1214 | 10/10 | 21 | 854 | 0.000077 |
| Qwen4 35B A3B | 10/10 | 22 | 509 | 0.000357 |
| GLM 5.3 Flash | 10/10 | 21 | 1100 | 0.000508 |
| Kimi K3.2 Flash | 10/10 | 21 | 990 | 0.004472 |

The mixed fixtures in `scripts/evaluate-text.ts` measure replies without a goal plan. All four models also stayed within the retry threshold on three open A1–B1 sessions. DeepSeek handled switching from coffee to water and kept the requested pullover in focus. Qwen replied fastest but used “letztes Woche” and switched to a jacket. GLM used “Hast du … aufgestanden?” and kept coffee in the order. Kimi sometimes repeated questions and switched garments. The conversation menu recommends DeepSeek and offers Qwen for speed.

| Goal candidate | Exact sets out of 25 | Extra goals | Missed goals | Median check | Total USD |
| --- | ---: | ---: | ---: | ---: | ---: |
| Kimi K3.2 Flash | 24 | 0 | 1 | 887 | 0.006361 |
| Gemini 3.8 Flash | 24 | 0 | 1 | 2126 | 0.015413 |
| GLM 5.3 Flash | 23 | 0 | 2 | 2465 | 0.000495 |
| Qwen4 35B A3B | 22 | 3 | 0 | 523 | 0.000452 |
| DeepSeek V4.1 Flash 1214 | 21 | 3 | 1 | 922 | 0.000341 |

All 125 goal requests returned priced results without retries. Kimi and Gemini both missed the implied comparison in “Englisch und ein bisschen Italienisch.” Kimi is recommended for matching Gemini at lower cost and latency. GLM is the lowest-cost option with no extra credit in these fixtures. Use minimal reasoning for all three goal choices and disable reasoning for the conversation choices.

The final DeepSeek and Kimi pairing took 921 ms per turn at the median and 2033 ms at p90 across six open turns. The 12 requests cost $0.001457 in total. All three sessions stayed within the retry threshold. Three replies exceeded the stricter vocabulary or sentence targets and one turn needed a second attempt.

| Corrections and memory | Correct reports out of 6 | Median report | Completion tokens | Total USD |
| --- | ---: | ---: | ---: | ---: |
| DeepSeek V4.1 Flash 1214 | 6 | 2102 | 1913 | 0.000298 |
| Kimi K3.2 Flash | 6 | 4270 | 1726 | 0.008855 |
| Gemini 3.8 Flash | 6 | 4921 | 2541 | 0.030108 |
| GLM 5.3 Flash | 6 | 7084 | 2637 | 0.000881 |
| Qwen4 35B A3B | 4 | 2418 | 3126 | 0.000996 |

Each model received three short dialogues with one error each (coffee article, verb position after *weil*, inversion after *dann*) and three correct controls from the same situations. A pass required the expected fixes only and a usable memory response. Memory labels were not independently scored. Qwen proposed a redundant edit, returned incomplete memory once and changed the valid “Einen Kaffee” to “Eine Kaffee”. DeepSeek gave the fastest and least expensive complete reports. Kimi and Gemini remain available for comparison. GLM was slowest on this task.

## Learning evidence in the report call

Use the fixed [Memory skills](memory-v1.md) in the single report call. Each mistake has a memory field with one skill ID, word for vocabulary or null for report-only feedback. Successful uses appear in observations with turnIndex, quote, skillId and outcome (correct or prompted). Only submitted learner quotes qualify. Never send earlier Memory evidence or request model-created titles. Targeted rechecks use the same fixed IDs and require acceptance.

Mistakes must match a retained correction. Exclude writing-only corrections and changes that differ only after surface formatting. A correct phrase echoed from the preceding partner is prompted. Never send recognition drafts. Validate memory independently of report corrections and use a transaction savepoint so publication failures keep usable reports.

The same analysis response may include `abilities` with an id from the supplied can-do list, a learner turnIndex and an exact said quote. Ignore unknown ids and unsupported quotes. Remove affected evidence on dispute, revision or transcript deletion.

### Manual goal evaluation

Run `node --import tsx scripts/evaluate-goals.ts` with an OpenRouter key in `MODEL_API_KEY` to test the default decision model. Optional positional model IDs compare candidates on the same synthetic dialogues. Set `DECISION_REASONING_EFFORT` to override the default. This is a live evaluation and is excluded from CI. Exact means the whole set of credited goals matches the expected set. Latency includes any permitted JSON retry. Provider failures are counted separately from incorrect classifications.
