# Sprechklar

Practise German with 24 chapters each at A1, A2 and B1 or an open A1–B1 conversation. The [grammar catalogue](docs/grammar-practice.md) offers 72 topics with two situations each. Save custom setups in My conversations and revisit related reports in Progress. Postgres stores learner profiles, sessions and turns.

The sidebar and Settings show the release version from `package.json`. Bump its `version` field manually when preparing a release.

## Google sign-in

Follow the [setup guide](docs/private-beta.md) for the five local variables and the additional Varlock key required on Vercel. Google sign-in is the default. To use the original single profile and local model without login, explicitly set `APP_MODE=local` on your private machine.

## Run locally with Neon

Local Next.js and Vercel use the same Neon database. Configure `.env.local` as described in the [setup guide](docs/private-beta.md). Local writes affect production. Use a disposable schema or branch for tests.

```sh
pnpm install --frozen-lockfile
pnpm db:migrate
pnpm dev --hostname localhost
```

Open [Today](http://localhost:3000). Restart the server after changing environment variables.

## Local checks

With Node.js 24 and pnpm 10.32.1:

```sh
pnpm install --frozen-lockfile
pnpm run validate
pnpm run typecheck
pnpm run lint
pnpm test
pnpm build
```

For database tests, set `DATABASE_URL` to an isolated PostgreSQL database, then run `pnpm db:migrate` and `RUN_DATABASE_TESTS=1 pnpm test`. For browser tests, set `E2E_DATABASE_URL` to a fresh isolated test database (the guidance fixture needs no earlier completions today) and run `pnpm test:e2e` with Google Chrome installed. Playwright applies migrations, starts Next.js on port 3314 and uses a controlled local model on port 55440. Test sessions remain in the test database.

## Text practice

Open [Settings](http://localhost:3000/settings), paste your OpenRouter key and choose **Test and save**. Each task has a recommended model. Corrections and memory use one shared report. The connection checks use a small amount of OpenRouter credit. If a check fails, the previous settings stay active. On success, choose **Start practising**.

Open a lesson, choose a scenario, and select **Start text practice**. Type the first message in German. Reopening its session URL restores the saved dialogue. Use **Retry reply** if the last message is waiting, or **End session** to close the conversation and view its saved transcript.

To run the ten scripted, synthetic conversations against the configured model:

```sh
pnpm run evaluate:text
```

Add `-- --active` to benchmark the single-profile development model. Without that flag the script uses the deployment defaults. The script prints replies, level checks, latency and any cost provided by the endpoint. Compare the same fixtures for role fidelity, naturalness and CEFR fit before choosing a hosted model.

The lesson’s vocabulary and sentence limits guide the reply. A small overshoot is recorded without interrupting the conversation. **Say it more simply** requests an alternate version beneath a partner reply. The alternate is shown for the current page view, while the original stays in the saved transcript and conversation context.
