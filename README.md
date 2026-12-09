# Sprechklar

The local foundation displays the six existing German lessons and provides Postgres storage for profiles, sessions and turns.

## Start with Docker Compose

From the project directory, with Docker Desktop running:

```sh
docker compose up --build --wait
```

Open [Today](http://127.0.0.1:3000) when Compose returns. [Database health](http://127.0.0.1:3000/api/health) checks that Postgres is reachable and the initial schema is present. Postgres is reachable from the web service as `db:5432`. Its data lives in the `postgres_data` named volume.

The Compose web service runs `npm run db:migrate` before starting Next.js. To apply migrations explicitly, run `docker compose run --rm web npm run db:migrate`. After changing the Drizzle schema, run `npm run db:generate` and review the generated files before rebuilding.

Compose uses local-only defaults for its private Postgres service. To use different credentials, supply `POSTGRES_PASSWORD` and a matching `DATABASE_URL` in a Git-ignored `.env` before the database is first created. Compose supplies the URL to the web container at runtime. Varlock validates the server-only URL using `.env.schema`. If web startup fails, check `docker compose logs web` and confirm the URL, credentials and database are correct. Production or shared databases need their own credentials.

`docker compose down` stops both services while preserving the database volume. Running `docker compose up --build -d` again reuses it.

## Local checks

With Node.js 24 and npm:

```sh
npm ci
npm run validate
npm run typecheck
npm run lint
npm test
```

To build or run Next.js directly, set `DATABASE_URL` in the shell or `.env.local`. The Compose database has no port published to the host, so for a host process use a Postgres instance it can reach.
