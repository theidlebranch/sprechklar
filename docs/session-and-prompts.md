# Session builder, prompts and checker

This is the core of the product. Code sets the session constraints, checks partner replies and records any residual level violations after one retry.

## 1. Session builder (pure function, no model call)

Input includes the learner-selected A1–C2 level, available practice context, optional targets and recent corrections. Output is a validated `SessionSpec`.

Steps:

1. **Level.** Load the selected CEFR profile and its grammar, vocabulary, register and reply limits.
2. **Context.** Use a reviewed suggestion if the learner brings only a level. Use the chosen lesson and scenario when present. Accept a free topic or a persona and topic even with no lesson. Freeze the resolved goal, roles and context for the session. Treat learner-entered context as data and keep level and feedback instructions separate.
3. **Target words.** Start empty. When the learner opts in, accept manual phrases or suggest relevant due cards, prioritising theme and past misses. Use the learner’s final selection. Start with a proposed cap of three targets and allow non-use in a given turn if a natural opening does not exist.
4. **Weak grammar.** The mistake category with the most mistakes in the last 5 sessions. If there are fewer than 3 mistakes in total, `null`.
5. **Limits.** Use the CEFR profile’s limits and apply the selected lesson’s narrower rules where present. If `settings.stretch` is on, add 2 to `unknownWordBudget`.
6. Store the spec before the first model call.

## 2. Known words

`known = common forms ∪ CEFR profile forms ∪ optional lesson forms ∪ session target forms`. Deck-derived forms can supplement the profile when available. Use human evaluation alongside token checks, especially for productive compounds, idioms and register at B2–C2.

- Matching is on normalised forms (lowercase, NFC, punctuation stripped, `ß` and umlauts kept).
- Forms come from the vocabulary cache (`docs/vocabulary-sync.md`). A word missing from `forms` counts as unknown even if it is the right word: the checker is conservative. Fix coverage by improving forms, not by loosening the checker.
- Names given to the partner in the prompt (for example "Frau Weber") are exempt. Keep that list in code.
- Digits are exempt.

## 3. Prompt builder (pure function)

The system prompt is built from the spec and the unit. English instructions, German conversation.

```
You are a conversation partner for a learner of German at level {{level}}.
Role: {{scenario.partnerRole}}. The learner plays: {{scenario.learnerRole}}.
Context: {{context}}. Topic: {{topic}}. Optional lesson goal: {{canDo}}.
When playing a persona, keep the role consistent. If asked about uncertain personal facts, express uncertainty.

LANGUAGE RULES (strict)
- Speak only German. Keep the partner dialogue in German.
- Every sentence has at most {{limits.maxSentenceWords}} words.
- Use only grammar from this list: {{allowedGrammar}}.
- Do NOT use: {{excludedGrammar}}.
- Prefer very common words. Use at most {{limits.unknownWordBudget}} words per reply that a beginner could not know.
- If target words are present, create a natural opening that invites one of them without supplying the target expression first: {{targetWords}}.
{{#weakGrammar}}- Create chances for the learner to practise: {{weakGrammar}}.{{/weakGrammar}}

CONVERSATION RULES
- Ask at most one question per reply. Use the level profile’s length and register, and respond naturally to the learner instead of asking a scripted question every time.
- Stay in the role and situation. If the learner leaves the topic, bring them back kindly.
- If the learner seems stuck (very short answer, "?" or "I don't know"), say it again more simply, still in German, with shorter words.
- Never correct the learner's mistakes yourself. Do not explain grammar.
- Do not use lists, emojis or stage directions. Plain spoken German only.
```

Per-turn message list: system prompt, then the dialogue so far (partner = assistant, learner = user, using `rawTranscript`). Keep optional topic and persona context distinct from system instructions. Opening turn: send an instruction "Start the conversation with a short greeting and your first question." Temperature 0.4 to 0.7; start at 0.5.

If a retry is needed, add one extra system message:

```
Your last reply did not fit the level. Problems: {{problems}}.
Say it again, shorter and simpler, with common words only.
```

`problems` is built by code, for example `sentence 2 has 13 words (max 10)` or `unknown words: Gaumenfreude, delikat`.

## 4. Checker (pure function)

Input: reply text, session limits, known set, exempt names. Output: `CheckResult`.

1. Split into sentences on `.`, `!`, `?` and line breaks.
2. Tokenise into words: letters, apostrophes and hyphens. Lowercase and normalise.
3. `longestSentence` = word count of the longest sentence.
4. `unknownWords` = distinct tokens not in the known set and not exempt.
5. `passed` = `longestSentence <= maxSentenceWords` and `unknownWords.length <= unknownWordBudget`.
6. Also fail if the reply contains an English stop-word list hit (`the`, `and`, `you`, `is`) with two or more hits.

Conversation loop rule: if `passed` is false, call the model again once with the retry message. Keep the second reply whether or not it passes. Store `regenerations` (0 or 1) and the final `check`.

Unit tests required: empty text, single word, no punctuation, umlauts and `ß`, hyphenated words, names, digits, a sentence exactly at the limit, English leakage.

## 5. Live hints

A hint is a one-line pointer shown after the partner has started to reply. It never blocks the reply.

1. **Rules first.** Run cheap checks on the learner's line, for example: noun with a known lemma used with the wrong indefinite article (`eine Wasser` against `das Wasser`), verb not in second position in a simple main clause, `ich` with a `du` verb form. Rules are deterministic and testable.
2. **No hint when the rule is uncertain.** Save uncertain cases for the report.
3. Show at most one hint per learner turn. Text is at most one line in `feedbackLanguage`, for example `Wasser is neuter: ein Wasser`.
4. Hints are off in timer mode and when `liveHints` is false.
5. Every shown hint is stored as a mistake with `origin: "hint"`.

## 6. Post-session analysis (one model call)

Input: the full transcript (learner raw transcripts with turn indexes), the session spec, allowed and excluded grammar, and the hint mistakes. Reuse this call for a candidate strength and next focus with learner-turn evidence. See `progress.md` for deterministic metrics, persistence and retry behaviour.

Request JSON only:

```
{
  "mistakes": [ { "turnIndex": 4, "said": "...", "better": "...", "category": "article-gender|verb-position|case|word-order|vocabulary|pronunciation-guess", "explanation": "...", "lemma": "..." } ],
  "notes": "optional one-line summary"
}
```

Code-side processing (never trust the model blindly):

1. Validate with the `Mistake` schema (add `sessionId` and `origin: "analysis"`). Drop invalid items, keep valid ones.
2. **Evidence check:** drop a mistake if `said` is not a substring of the learner's raw transcript for that turn after normalisation. This removes invented quotes. On recheck, use the learner’s corrected version if present, skip unresolved disputed turns and keep previous correction dismissals. See `progress.md` for the targeted recheck flow.
3. **Merge with hints:** same `turnIndex` and same `category` as a hint → one mistake with `origin: "merged"` and the analysis explanation.
4. Cap at 8 mistakes per session, most frequent categories first, so the report stays readable.
5. **Words used:** run the word matcher over all learner turns for the target words (see `docs/vocabulary-sync.md`). Do not use the model for this.
6. Transcript errors caused by speech to text are expected. Use category `pronunciation-guess` only when the model thinks the transcript word looks like a mishearing of a valid word; these mistakes are shown but never become Anki cards.

## 7. Model selection test (run by hand, once)

Goal: choose the cheapest model that obeys the language rules.

1. Pick 3 to 5 candidate open-source models available through an OpenAI-compatible endpoint.
2. For each candidate, run 10 sessions: 5 at A1 (units a1-u01, a1-u02), 5 at A2 (a2-u06, a2-u07). Use a scripted learner (fixed answers, including one wrong or very short answer per session) so runs are comparable.
3. Record per model: checker pass rate on the first reply, share of sessions where the retry fixed the problem, average reply length in words, how often it used English, how often it asked more than one question, average latency, cost per 100 replies.
4. Read 10 replies per model by hand and mark any unnatural German or forbidden grammar (`notYet`).
5. Pick the model with a first-reply pass rate of at least 80% at A1 and at least 85% overall after retry, then the lowest cost. If none reach it, loosen nothing: try a larger model or tighten the prompt.

## 8. Level-contract test (run by hand after prompt changes)

Ten full sessions on mixed units, plus open-practice fixtures at each A1–C2 level. Include custom topics, low-context starts, role fidelity and unaided recall in the review. For each partner reply: checker result, plus a human check for natural German and forbidden grammar. Done criterion for phase 1 in `docs/phases.md`: at least 9 of 10 sessions stay inside the limits for every reply after retry, and no reply uses a `notYet` structure in a way the author notices.
