# Session analysis and progress

The progress page answers three questions. How much German did I practise? What is starting to stick? What should I try in my next conversation?

Progress gives short definitions for Words used, Speaking time and Phrases used on hover and keyboard focus. About (`/about`) groups the full counting rules by activity, vocabulary and recall. The [glossary](glossary.md) remains a reference for contributors. Links to the former glossary redirect to About.

## Current counting rules

Today and Progress count ended sessions with a learner submission. Empty sessions can still appear in History. Dates use the Berlin completion day. Elapsed minutes use the session start and end, including thinking time and delays. The chart shows daily cumulative distinct word forms over the last 7 (default), 14 or 21 days, including today. The prior day supplies the baseline. Each point shows the total and gain for its day. The reuse view starts counting each form on the day of its second distinct conversation. See the [glossary](glossary.md). The calendar lists sessions on the selected day.

The first version derives matches on demand from retained submissions. It ignores case and punctuation and preserves umlauts and ß. Essentials require contiguous tokens within one sentence and message. Each matching conversation counts once per entry. Word forms may match several notes with different meanings. There is no automatic sense disambiguation. Grouping by one, two or three or more conversations describes frequency only. Manual targets use the recall rules below. Opportunity scoring remains future work.

### Essentials guidance

Progress shows a curated example, last Berlin date and the number of conversations with at least one use without an immediate cue. A partner phrase in the immediately preceding turn counts as a cue. A saved correction counts when its quote matches the submitted turn, includes the phrase and the revision removes it. A later uncued use can still count in that session. For mixed evidence we show uncued use first, then an unchanged echo, then a revised use. This estimates familiarity only. Hints outside the transcript, missing analysis and corrections to fragments limit what can be inferred.

Before the first completion of the day, Today looks for a matching scenario at the last practised level. It prioritises expressions last echoed or revised, then expressions last seen outside the rolling seven days. Within each group it favours fewer uncued conversations, then older dates, then catalogue order. An unseen expression never triggers a recommendation. With no match the daily rotation remains. After completion the existing lesson continues.

The learner can practise freely (default) or select one of up to three expressions for the scenario. The session freezes that selection and asks the partner to create a natural opening in the existing turn request. Only curated text enters the prompt. No review dates are assigned. Deleting a transcript removes its evidence on the next read.

## What to measure

| Measure | How it is computed | How to show it |
| --- | --- | --- |
| Sessions and conversation time | Count deliberate completions. Sum elapsed time from the first practice turn to the end of the session. Exclude abandoned sessions from totals by default. | Sessions and conversation minutes by week. Label elapsed time clearly because it includes thinking, listening and response delays. |
| Learner speaking time | Add recorded learner audio durations when available. With push-to-talk, this measures clip length, including pauses. | Show as an approximate speaking-time figure. Keep typed fallback and missing timing distinct from measured audio. |
| Learner sentences and turns | Use submitted text, including edits, for all learner metrics and quotes. Count learner turns. Estimate sentences from a German-aware segmenter with a fallback for unpunctuated transcripts. | Show sentence count as an estimate and make learner turns available as the simpler count. |
| Unique words | Count distinct normalised word forms in learner transcripts. Preserve umlauts and ß. For a time range, count the union of retained forms rather than adding session totals. A transcript-deleted session can retain its individual numeric count, but its forms no longer contribute to the range-wide total. | Label this as distinct word forms used. `gehe` and `ging` count separately at first. Broader lemma grouping can come later. |
| Active recall | Use saved evidence for independent use, repetition, use needing a correction and non-use. Track whether the conversation provided an opportunity when there is usable evidence. | Show a breakdown across sessions with targets. Keep zero-target sessions out of recall rates, and distinguish unused targets from targets the partner never made room for. |
| Recurring corrections | Group confirmed, evidence-backed corrections by stable category across completed sessions. Count sessions affected as well as examples, so one long conversation cannot dominate. | Start by requiring evidence in at least two separate sessions before calling an issue recurring. Compare recent sessions at similar levels and session types when possible. |
| Reinforced skills | Identify concrete successes, such as a target used independently in several sessions or a previously corrected phrase used accurately later. | Show the supporting examples. Missing corrections alone provide little evidence that a skill improved. |

Use the learner’s own recent history as the baseline. The assistant has a different role and can produce more text on demand, so its vocabulary and sentence counts make a poor learner benchmark. Use partner turns to establish context, such as whether the partner supplied a phrase that the learner repeated. Keep a single-session snapshot separate from any claim about improvement.

## Processing after a session

1. **Save the session and deterministic metrics.** Close the session and compute timing, turn counts, word forms and first-pass recall evidence from saved turns. Use the existing session ID and a metrics version so retrying can replace a result without counting it again.
2. **Run one whole-session model analysis.** Reuse the report call to propose corrections, a concrete example of something the learner did well and a candidate next focus. Ask for learner turn references and exact quotes. Code verifies that the quote occurs in the cited learner turn and marks uncertain transcript findings separately. An exact quote is evidence that the text was recorded. It still requires a valid correction or interpretation.
3. **Build the progress view from saved results.** Derive trends and candidate practice priorities from repeat observations. If the analysis is pending or unavailable, show deterministic totals and any previously confirmed findings. Retry the analysis independently, replacing its results and preserving learner confirmations or dismissals.
4. **Suggest one useful next practice.** Prefer a repeated, evidenced issue the learner can realistically practise at their current level. Link to a suggested topic, situation or manual targets. Also point out one specific success when there is evidence. For example, “You used *einen Termin vereinbaren* independently in two sessions. Next time, try using it in a past-tense explanation.”

## Storage and privacy

Save learner-owned session context, timestamps, structured counts and optional audio-duration measurements, along with evidence-backed corrections, recalled targets, and a small set of analysis findings. Keep links to their source turns and version the result so definitions can change. Audio stays ephemeral. Keep raw model-output blobs, hidden prompts and provider credentials out of the analytics records.

Keep derived metrics rebuildable from retained session data. Keep analytics in their own Postgres record, linked by a unique foreign key from `session_analytics.session_id` to `sessions.id`. Store transcripts and text-backed findings separately from numeric aggregates. The report offers two clearly named actions:

- **Delete transcript, keep activity.** Keep the session shell and numeric metrics such as duration, turn and sentence counts, and the per-session count of distinct forms. Delete stored dialogue, learner transcript edits, quoted corrections, per-word forms and other text-backed findings. Drop dependent practice recommendations and recall evidence, and label metrics that use only retained transcripts. Repeated analysis or a job already in flight must respect the deletion and cannot publish fresh text-backed results for that session.
- **Delete session.** Remove the session and its linked analytics from totals, as well as the transcript and findings. Anki cards already sent are separate records in Anki.

## Applying a suggested focus

Put a small **Try next** card on Progress and surface the latest recommendation on the session report. The card explains the suggestion with a short example. **Practise this** opens Today with an editable focus already selected, such as **Past tense · describe what you did yesterday**. The learner can change the topic, remove the focus or start. Opening Today normally leaves the focus empty.

## When the learner disputes feedback

| Report action | Immediate effect | Optional follow-up |
| --- | --- | --- |
| **I didn’t say that** on a transcript turn | Mark the recognition as disputed. Set aside corrections, word matches and recommendations that depend on the turn. Keep timing and turn counts. Exclude its words and sentences from trusted transcript-derived counts until resolved. | Offer **Edit what I said**. Keep only the revised learner wording. Recompute the affected text metrics from the learner’s version and offer **Recheck this turn** for feedback. With audio kept ephemeral, there is no original recording to retranscribe after the session. |
| **This correction is wrong** on a correction | Dismiss that finding, leave the transcript intact and remove the finding from progress and Anki-export suggestions. Re-evaluate only usage classifications that depended on it. | Offer **Recheck correction**. Send the relevant turn and enough surrounding context to the configured model. Show the result as a new suggestion for the learner to accept or dismiss. |

A dispute immediately affects future practice without making a model request. A recheck runs only when the learner asks for it. A full-report retry must respect saved disputes, dismissals and transcript edits. Use the current report revision when writing results so an older job cannot overwrite newer feedback or a deletion.

### Revision and review rules

Every report action names the revision the learner saw. Saving a decision invalidates a running analysis. If unedited messages still need analysis, the learner can retry it. That retry omits disputed and edited learner messages, respects dismissed corrections and keeps accepted suggestions. A disputed or edited message loses its original goal checks. Dismissing a correction alone preserves the achieved goal. A disputed message cannot establish non-use, so while any dispute remains we show only targets matched in other messages.

A recheck sends the current message, level, preceding partner reply if present and the selected phrase for a correction. One suggestion can await review per report. Its text stays out of metrics, coaching and follow-ups until accepted. Saving revised wording replaces the learner message and clears decisions and findings for that turn. It does not rewrite the partner’s replies.

Deleting a transcript keeps session setup, dates and numeric counts. History still opens that activity and offers full deletion. Apply migration `0005_report_feedback` before using these controls.

## Progress dashboard

Overview shares the report detail preference and defaults to Simple. Speaking time adds active speech and typing intervals only for timed sessions. Missing times display as a dash. Calendar minutes remain elapsed time. The 52 Monday-first weeks include the current week through today. Vocabulary growth requires words on two Berlin dates. Toolkit suggestions prioritise unused scenario opportunities, then lesson starters and general expressions. History contains recent reports, follow-ups and recall.

Nerd shows up to 14 measured points per series. Daily active time requires two dates and compares active and elapsed totals over the same timed sessions. Other trends need three measured sessions. Count mixed turns as spoken, edited dictations once per turn, hints once per assisted turn and English fallbacks once per flagged turn. Time to start speaking averages nonnegative intervals from partner playback end to speech onset. Exclude missing measurements. Exposure counts each spelling once per conversation.

The mistake table maps learning memory’s Improving and Consistent to improving and beaten. Other patterns with corrections are active. Arrows show recurrence or recovery according to those states. The can-do checklist uses quoted learner evidence from the existing report call. Older reports receive no backfill.

## Manual vocabulary follow-ups

Each selected expression has a history in Progress. A recent miss, repetition or corrected attempt can reopen the original situation or custom topic with one editable target. After one independent use, another attempt has lower priority. Two consecutive independent results in the recent same-level window retire that suggestion. Dismissing a manual suggestion stores a hash of the normalised identity. Changing the situation or clearing the expression drops the source link. The existing curated focus keeps its own sequence.

## Learning memory

Apply migration `0009_learning_memory` before deploying. It adds shared categories and lesson-sized patterns, private observations linked to submitted turns, and learner-specific deletion boundaries. Existing reports are left alone. There is no backfill or new model call.

The conversation and transcript show the same background review state. You can open a report during analysis. A failed or expired review can be retried. Missing or invalid memory data leaves the report available with a notice. A stale report revision cannot publish new observations.

Progress groups lesson-sized patterns by category after corrections in two separate conversations. Memory includes single observations too. Both show up to five recent examples linking to the source turn. Each quoted example counts toward the totals. Each conversation counts at most once toward a streak, in order of completion. A correction takes priority over an independent success in that conversation. Prompted usage, missing evidence and unrelated conversations leave the streak unchanged.

- **Observed** means there is evidence but fewer than two conversations with corrections.
- **Recurring** means corrections occurred in at least two conversations.
- **Improving** requires two successive independent successes after recurring corrections.
- **Consistent** requires at least three conversations with corrections followed by five successive independent successes.
- **Needs attention again** follows another correction after improving or consistent. A new qualifying success streak restores the corresponding state.

These are estimates based on model interpretations of actual quotes. The thresholds live in `learningRules`. The current session level does not limit the learning catalogue.

Dismissing a correction removes its linked observation. Editing or disputing a message removes its observations. Rechecks only contribute after acceptance and with validated lesson information. Transcript or session deletion cascades to source-linked observations. Forgetting a pattern or all memory removes the learner's observations while keeping reports and shared definitions. A timestamp prevents old sessions from repopulating forgotten evidence on retry. The private JSON download contains all retained observations with dates and lesson names.

### Memory evidence and diagnostics

The single report call selects existing patterns by numeric references scoped to its catalogue, using meaning across different phrasings. The catalogue includes reviewed curriculum titles even on first use. Corrections can carry pattern IDs directly, validated against the retained correction. New shared titles must pass the generic language-term check. Verified grammar findings also contribute under reviewed curriculum titles, even if the learning array is malformed. Each example must be grounded in submitted learner text. Writing-only changes, dismissed feedback and disputed evidence stay out. A failed pattern insert rolls back its own group. Sentry receives stage, issue counts and safe database codes without model or transcript text.

Memory prioritises recurring corrections, links evidence to reports and offers mapped grammar practice. A correction is resolved against its retained turn, exact wording and replacement key. Two replacements for the same quote can be dismissed independently. Ambiguous historic titles do not select a lesson. Reports distinguish missing evidence, classification problems and failed saves. Only this learner’s previously corrected skills receive a revisit flag. Prior examples never supply evidence for a new report.

The Essentials legend counts conversations (zero, one, two or three and above). Metrics count token-bearing attempts and calculate nearest-rank P50 and P95 from recorded durations in the selected range.

Memory also shows retained spoken corrections without a linked pattern under “Corrections from reports”. They do not affect trends or modify saved reports. Disputed or dismissed evidence is excluded. Because unlinked corrections cannot be attributed to a forgotten pattern, only corrections after the latest forget or reset appear here.

The reviewed catalogue also covers spoken vocabulary and conversation skills. Select their numeric IDs when applicable. When proposing a new shared skill, omit the ID and provide both restricted labels. Missing titles and rejected labels have separate diagnostic counts.
