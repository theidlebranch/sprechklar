# Sprechklar

Practise German with 24 A1 chapters, three A2 lessons or an open A1–B1 conversation. Today’s [Grammar tab](docs/grammar-practice.md) offers 72 topics with two situations each. Save custom setups in My conversations and revisit related reports in Progress. Postgres stores learner profiles, sessions and turns.

## Google sign-in

Follow the [setup guide](docs/private-beta.md) for the five local variables and the additional Varlock key required on Vercel. Google sign-in is the default. To use the original single profile and local model without login, explicitly set `APP_MODE=local` on your private machine.

## Run Next.js on the Mac

Start Docker Desktop. For the default local database, put `DATABASE_URL=postgresql://sprechklar:sprechklar@127.0.0.1:54329/sprechklar` in the ignored `.env.local` file. Keep the Compose web service stopped while using port 3000 for Next.js.

```sh
docker compose up -d --wait db
pnpm db:migrate
pnpm dev --hostname localhost
```

Restart Next.js after changing the local settings. Check [database health](http://localhost:3000/api/health) before starting a lesson. Both startup modes share the same Postgres volume.

## Start with Docker Compose

From the project directory, with Docker Desktop running:

```sh
docker compose up --build --wait
```

Open [Today](http://localhost:3000) when Compose returns. [Database health](http://localhost:3000/api/health) checks that Postgres is reachable and the initial schema is present. Postgres is reachable from the web service as `db:5432`. Its data lives in the `postgres_data` named volume.

The Compose web service runs `pnpm run db:migrate` before starting Next.js. To apply migrations explicitly, run `docker compose run --rm web pnpm run db:migrate`. After changing the Drizzle schema, run `pnpm run db:generate` and review the generated files before rebuilding.

Compose uses local-only defaults for its private Postgres service. To use different credentials, supply `POSTGRES_PASSWORD` and a matching `DATABASE_URL` in a Git-ignored `.env` before the database is first created. Compose supplies the URL to the web container at runtime. Varlock validates the server-only URL using `.env.schema`. If web startup fails, check `docker compose logs web` and confirm the URL, credentials and database are correct. Production or shared databases need their own credentials.

`docker compose down` stops both services while preserving the database volume. Running `docker compose up --build -d` again reuses it.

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

To build or run Next.js directly, set `DATABASE_URL` in the shell or `.env.local`. The Compose database has no port published to the host, so for a host process use a Postgres instance it can reach.

## Text practice

### Conversation model settings

Open [Settings](http://localhost:3000/settings) to select a conversation model. For OpenRouter, try the suggested DeepSeek V4.1 Flash model, enter your API key, then select **Test connection** and **Save**. Use **Use deployment defaults** to discard the saved override and its key.

In single-profile mode, to enable saving, set a stable `MODEL_SETTINGS_ID` in the Git-ignored project `.env`. Use a unique value for each deployment that shares Postgres. Generate a 32-byte key with `openssl rand -hex 32` and set it as `MODEL_SETTINGS_ENCRYPTION_KEY` in the same file. On Vercel, set it as a sensitive environment variable and enable deployment authentication before exposing the app. Keep the encryption key when moving or restoring the database. If you lose it, replace or remove the saved provider key in Settings.

### Local Ollama and deployment defaults

Start Ollama on your Mac and check the exact installed model name with `ollama list`. Set these variables in the Git-ignored project `.env` for Docker Compose:

```dotenv
MODEL_BASE_URL=http://host.docker.internal:11434/v1
MODEL_NAME=gemma4:12b-it-qat
MODEL_REASONING_EFFORT=none
```

Use the model name installed on your own machine. Set the reasoning option only if the endpoint supports it. For an OpenAI-compatible hosted provider, set its HTTPS base URL and model with `MODEL_API_KEY` and omit the reasoning option unless supported. If running Next.js directly on the Mac, set `MODEL_ENDPOINT_NETWORK=local` and use `http://127.0.0.1:11434/v1` for Ollama. Keep Ollama on loopback with Docker Desktop.

Run `docker compose up --build --wait` after updating environment values. Changes saved from the app apply on the next model request. Open a lesson, choose a scenario, and select **Start text practice**. Type the first message in German. Reopening its session URL restores the saved dialogue. Use **Retry reply** if the last message is waiting, or **End session** to close the conversation and view its saved transcript.

To run the ten scripted, synthetic conversations against the configured model:

```sh
docker compose exec web pnpm run evaluate:text
```

Add `-- --active` to benchmark the model selected in Settings, including its saved key. Without that flag the script uses the deployment defaults. The script prints replies, level checks, latency and any cost provided by the endpoint. Compare the same fixtures for role fidelity, naturalness and CEFR fit before choosing a hosted model.

The lesson’s vocabulary and sentence limits guide the reply. A small overshoot is recorded without interrupting the conversation. **Say it more simply** requests an alternate version beneath a partner reply. The alternate is shown for the current page view, while the original stays in the saved transcript and conversation context.
