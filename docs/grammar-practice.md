# Grammar through conversation

The learner's December 2026 speaking checklist supplies 72 stable topic IDs. A topic names a broad area, while each available conversation practises a narrower point. Topic numbers are independent of chapter numbers. The checklist's DW and extra labels describe its sources. These levels are learning suggestions, not exam guarantees.

Use **Today → Grammar** or bookmark `/?tab=grammar&level=A1&topic=A1-07#lessons`. Pick one topic, optionally read the rule and two examples, choose a situation and start. Opening a topic saves nothing. A completed focused conversation with a learner message counts once regardless of the outcome. Ordinary practice can contribute evidence without increasing this count.

## Coverage

The validated catalogue in `src/lib/grammar-topics.json` is the coverage record. Each row keeps the speaking objective, drill and example. Only a reviewed practice point with compatible situations can start. Run `pnpm validate` for current totals by level. The catalogue test checks all IDs and scenario mappings.

| Pilot | Practice point | Situations |
| --- | --- | --- |
| A1-07 | Masculine accusative after es gibt | Moving to Giesing, A local recommendation |
| A1-12 | können with a final infinitive | After rehearsal, Art club |
| A1-13 | abfahren and ankommen | A platform change, A call from the train |

## Session contract

An optional grammarId on the start request and saved session selects the practice point. The server validates the scenario and level. Ordinary lessons retain their limits, goals and closing behaviour. The partner should create a natural opportunity and accept a different response. Never require a quota of repetitions.

The existing report call can return grammar observations with a topic ID, submitted quote, learner turn and outcome. Treat a missing observation as unknown. Earlier reports need no backfill. The presence of an exact quote does not guarantee a correct interpretation. Keep transcript corrections beside their messages and show the selected point in History and the report.

Run `pnpm evaluate:text --grammar` for six short exchanges with the local conversation model. Review role fidelity, opportunity to use the target and lesson exclusions separately from the automated overshoot threshold. The ordinary ten-session check remains `pnpm evaluate:text`.

## Personal practice

The newest ready report, Today and Progress share a single suggestion. Press **Practise this** to open an editable draft. A direct visit to Today has no preselected personal focus. Clearing the focus opens up other situations at the same level. History lists each conversation once. Progress groups report links by practice point or expression across situations.

Use the latest ten retained conversations at the last practised level. Prioritise a chosen focus, recurring grammar observations, recurring phrase observations, then transfer to an untried situation. Two distinct conversations with cues or corrections support a recurring suggestion. Two consecutive observed uses without cues retire that suggestion. An unobserved attempt is neutral. Dismissing a suggestion saves only its key in the learner profile. Allow it again from the corresponding section in Progress.

Starting with the original focus rechecks the learner's sequence and stores its key and up to two source IDs alongside the session. Cleared or changed focuses start ordinary practice with the final choices. Removing a transcript excludes its evidence from future suggestions. No model request is needed to browse, edit or dismiss recommendations.

## Pilot review

The local configured model passed the automated overshoot threshold in all ten ordinary fixtures. After adding shorter train partner examples the coached pilot reached 6/6 across twelve turns with 14 requests, median 6,258 ms and p90 14,514 ms. Earlier runs surfaced mixed-script output and overly complex platform announcements. The checker now retries mixed-script responses under the existing budget. The reviewed final replies stayed in the six roles. Some supplied the target form themselves, used unfamiliar vocabulary such as Bahnsteigwechsel or asked two questions. The overshoot threshold allows minor violations. This was a short text evaluation, not independent human qualification, real speech timing or a hosted benchmark.

## A1 expansion

Each of the 21 A1 topics now has two compatible choices. Several topics reuse the same situation with different goals, so these 42 pairings are not 42 distinct scenarios. Every pairing is checked for scenario identity, level, retained lesson constraints and the selected rule in the conversation prompt. Every reviewed example must pass the evidence check. The model still decides whether the learner attempted the point. Pattern checks only filter those claims and can miss alternative wording. Only the six pilot situations have a dedicated real-model run.
