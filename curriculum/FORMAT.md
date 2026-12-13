# Curriculum format

One JSON file per unit, in the folder for its level (`curriculum/a1/`, `curriculum/a2/`). The schema is `CurriculumUnit` in `src/lib/schemas/unit.ts`. Run `pnpm run validate` after every change.

## File naming

- File name = unit id + `.json`, for example `a2-u07-restaurant.json`.
- Id pattern: `<level>-u<NN>-<slug>`. Numbers give the planned order inside a level. Gaps are fine while units are still being written.

## Fields

| Field | Rule |
| --- | --- |
| `title` | Short English title. |
| `canDo` | One sentence that starts with a verb ("Order food...") and says what the learner can do after the unit. Based on CEFR can-do statements, in your own words. |
| `grammar` | Grammar allowed in partner replies. Name the structure, give a tiny example in brackets when it helps. |
| `notYet` | Grammar that partner replies must avoid. Keep it concrete ("Perfekt", "Genitiv"). It matters as much as `grammar`. |
| `vocabThemes` | Word themes that match theme tags on Anki cards (lowercase English). |
| `scenarios` | At least one. Each has a slug id, title, partner role and learner role (English, used in the prompt). |
| `limits` | `maxSentenceWords` and `unknownWordBudget`. A1 starts at 7 and 1, A2 at 10 and 2. |
| `sources` | Where the idea came from, for example "CEFR A1 can-do statements". Never paste copyrighted text. |

## Writing guidelines

1. Keep a unit small: one real-life situation, one or two new grammar points.
2. Every unit lists what it builds on only through the cumulative rule: a unit may use all `grammar` of earlier units in the same or lower level. The session builder applies this rule; do not repeat earlier grammar here.
3. Scenarios must allow short turns. Prefer situations where the partner asks simple questions and the learner answers.
4. Include at least one scenario where something goes slightly wrong (wrong item, missing information). It forces useful language.
5. Review LLM-drafted units by hand. Check that `grammar` is really taught at that level and that nothing in `notYet` is used by the scenario itself.

## Other files in this folder

- `common-words.json`: normalised word forms that are always allowed (articles, pronouns, `sein`/`haben`, numbers, question words, basic prepositions). The checker adds these to the learner's known words.

Use optional `practiceForms` for common, reviewed German forms that the partner can use in the lesson. Include useful inflections where they are common in the scenario. The text evaluation checks vocabulary against these forms and the shared list.

A scenario can also set `register` to `du` or `Sie` and provide a short German `partnerExample`. Use a line a person in that role could plausibly say. The model uses it for tone and wording.

Numbered chapters use `chapter` for the display number and `section` for the expandable group. Keep the chapter number in sync with the zero-padded unit ID. The first grammar entry is a learner-facing hint with a German example. Each scenario's `task` describes what the learner should produce.
