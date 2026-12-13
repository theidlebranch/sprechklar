# Speech test plan

Goal: choose speech to text (STT) and text to speech (TTS) providers with evidence. Test a hosted adapter and a compatible URL option for both STT and TTS. Browser speech and Mistral Voxtral remain candidates, subject to the same German test fixtures. Run the benchmark with a small throwaway page or script and reuse the configured adapters for onboarding health checks; do not build the speaking session before the results are in.

## Candidates

| | Browser (Web Speech API) | Mistral Voxtral |
| --- | --- | --- |
| STT | `SpeechRecognition` with `lang = "de-DE"`. By default the browser may send audio to a server. `processLocally = true` asks for on-device recognition, which needs a downloaded language pack and is not supported everywhere. | Batch and realtime transcription models. Check the current docs for German support, price and latency. |
| TTS | `speechSynthesis` voices. Quality depends on device and operating system. | Voxtral TTS. German is supported. List price at the time of writing: $0.016 per 1,000 characters. |

Record browser name and version, operating system, and for Mistral the model id and date of each test.

## Test 1: error-keeping (most important)

Speech to text engines are built to output correct text, so they may repair the learner's mistakes. We need the transcript to keep them.

1. Write 20 German sentences, each with one deliberate mistake, 5 per type:
   - wrong article or gender (`ich möchte eine Wasser`)
   - wrong verb position (`Heute ich gehe ins Kino`)
   - wrong case or ending (`Ich sehe der Mann`)
   - missing word (`Ich gehe Supermarkt` instead of `Ich gehe in den Supermarkt`)
2. Read each sentence aloud at normal speed, with the mistake, into each provider. Same microphone, quiet room.
3. For each result mark: **kept** (the mistake is in the transcript), **repaired** (the transcript is correct German), **other** (a different error appeared).
4. Count kept, repaired and other per provider and per mistake type.

Pass line: at least 14 of 20 mistakes kept. Anything lower means the provider hides too many errors for the mistake log to be honest. In that case consider a different recogniser model or a provider setting that disables normalisation, if one exists.

## Test 2: delay

Measure time from the moment the learner stops speaking to the moment a final transcript is available. 20 utterances of 3 to 8 seconds per provider. Report median and 90th percentile in milliseconds. For TTS: time from request to first audio, and to full audio, for 10 partner lines of 60 to 120 characters.

Target, to be confirmed by the author after trying: STT median under 1 second, TTS time to first audio under 1 second, so that a whole turn (STT + model + TTS) feels like conversation. Use measured numbers, not hopes.

## Test 3: listening quality

Play the same 10 partner lines (taken from real model replies at A1 and A2) in each voice. Judge:

- Is every word clear at normal speed?
- Is there a slow playback option, and does it stay natural?
- Does it handle `ß`, umlauts, numbers and prices ("3,50 €") correctly?
- Does it get tiring to listen to for 15 minutes?

Score each voice 1 to 5 on clarity, naturalness and speed. Only voices with clarity 4 or more are candidates.

## Test 4: cost estimate

1. Count the characters the partner speaks in a typical 15-minute session (use a real stored session).
2. Multiply by the TTS price per character. Add the STT price per minute for the learner's speaking time.
3. Write the result per session and per month at 5 sessions per week.

## Decision

Choose the cheapest combination that passes Test 1, has acceptable delay (Test 2) and a clear voice (Test 3). Mixing providers is allowed through the adapter interface (for example browser STT with Mistral TTS). Write the decision at the top of this file when made.

## Results table (fill in)

| Provider | Test 1 kept/20 | Test 1 repaired | Test 2 STT median ms | Test 2 TTS first audio ms | Test 3 clarity (1-5) | Test 4 cost per session |
| --- | --- | --- | --- | --- | --- | --- |
| Browser, on-device |  |  |  |  |  |  |
| Browser, default |  |  |  |  |  |  |
| Mistral |  |  |  |  |  |  |

## Hygiene

- Never store audio from tests in the repository.
- Keep the 20 test sentences in `docs/speech-test-sentences.md` once written, so tests can be repeated when a provider changes.

## Local browser check

From the repository root, run `python3 -m http.server 3101 --bind 127.0.0.1 --directory scripts/speech`.
Open `http://127.0.0.1:3101/` in the browser you use for practice. The page
contains 20 fixed prompts and ten playback samples. Read the prompts yourself.
Select Stop as you finish, then score the transcript. Stop-to-final is an
approximation. Playback timing uses the browser's start and end events.

The test page only starts recognition with the on-device German pack and only
lists local German playback voices. It keeps transcripts and scores in the tab.
The test requires no database, OpenRouter request or audio files. In practice,
the selected conversation model receives transcript text, and Postgres saves
that text unchanged. A future cloud speech option would require explicit
selection and would send audio to the selected transcription provider.

## Chrome on-device benchmark

2026-12-12, Google Chrome on macOS, one learner, 20 guided prompts. Chrome
preserved 14 mistakes, corrected one (sentence 13), and introduced other
differences in five (2, 5, 7, 15, 18). The count treats additions or substitutions
as other even when the original error is still visible. This meets the 14/20
threshold for a push-to-talk trial with a transcript preview. This run did not
capture end-to-end voice latency. Anna was the learner’s preferred local voice.
