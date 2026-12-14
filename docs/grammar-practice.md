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
