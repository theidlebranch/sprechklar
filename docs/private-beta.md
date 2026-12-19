# Google sign-in on Vercel and localhost

Local development and production share Neon. Keep vocabulary exports on your machine. No Anki service or audio bucket is needed.

## Set up the deployment

1. Create a Neon database. Copy its direct connection string with TLS for migrations. In a fresh terminal at the project root, run the following in zsh. The prompt hides the URL. This applies all checked-in migrations including 0007.
   ```sh
   read -rs 'NEON_DIRECT?Neon direct URL: '
   DATABASE_URL="$NEON_DIRECT" node --import tsx scripts/migrate.ts
   unset NEON_DIRECT
   ```
2. Create a Vercel Next.js project with Node 24, pnpm and the standard build command. Reserve a stable production domain. Keep preview environments separate. Include the Drizzle migrations and pnpm lockfile in the deployment source.
3. Create a Google OAuth web client. Add the exact redirect URIs `https://YOUR-DOMAIN/api/auth/callback/google` and `http://localhost:3000/api/auth/callback/google`. For general access, use an external audience and publish the OAuth app. Google may restrict access while the client is in testing.
4. Set six production variables in Vercel. The local worksheet `.env.beta.local` is ignored by Git and Vercel. Keep each generated secret separate. Never paste them in chat or commit them.

| Variable | Purpose | Where it comes from |
| --- | --- | --- |
| _VARLOCK_ENV_KEY | Encrypts the configuration bundled at build time. Vercel needs the same key at build and runtime. | Generate with `pnpm exec varlock generate-key --plain` and save as a sensitive variable |
| DATABASE_URL | Stores profiles, sessions, reports and encrypted keys | Neon pooled Postgres URL with TLS |
| AUTH_GOOGLE_ID | Identifies this app to Google | Google web client ID |
| AUTH_GOOGLE_SECRET | Allows the server to exchange a Google sign-in code | Google web client secret |
| AUTH_SECRET | Protects Auth.js sessions. Changing it signs users out | Generate with `openssl rand -hex 32` |
| MODEL_SETTINGS_ENCRYPTION_KEY | Encrypts learner API keys. Changing it makes existing keys unreadable | Generate separately with `openssl rand -hex 32` |

5. Deploy or redeploy after changing variables. Each environment you build, including Preview if enabled, needs its own configuration. Use a separate database for previews. Use the stable domain for sign-in. Vercel Deployment Protection can independently limit access.
6. In a private window, verify that Today asks for Google. Sign in, open Settings and test and save a personal OpenRouter key. Return to Today, finish a conversation, and reopen its report from History. Verify a second account starts with empty history and no key, cannot open the first report, and can practise with its own key. Test sign-out.

## Check the Vercel build locally

A normal local build skips Varlock’s Vercel packaging step. With local application settings available, run this check in a subshell. It uses a temporary key for this build only. Rebuild normally before running a local production server.

```sh
(
  export _VARLOCK_ENV_KEY="$(pnpm exec varlock generate-key --plain)"
  VERCEL=1 CI=1 pnpm build
)
```

## Local development and optional settings

For direct development use `.env.local` with the five application variables (omit `_VARLOCK_ENV_KEY`), the production Neon URL, the same provider encryption key and settings namespace, and a separate local AUTH_SECRET. Restart the server and open http://localhost:3000/signin. Use the same hostname and port throughout sign-in.

- Google sign-in is the default everywhere. Only use `APP_MODE=local` on a private development machine to bypass login and use the original single profile. Vercel ignores this override.
- `BETA_EMAILS` has been removed. Any Google account returning an email can sign in. There is no separate email verification step or email-only login.
- Omit `MODEL_SETTINGS_ID` on a fresh Google deployment. It selects a settings namespace when sharing a database. Keep an existing value unchanged to retain access to saved keys. The legacy single-profile mode still needs it to save settings.
- No deployment-wide model key or model URL is needed. Each learner supplies their own OpenRouter key.

## Data and limits

Google subject IDs identify learners independently of email. Use the same production secrets across redeploys. The app encrypts provider keys. Submitted messages, reports and progress are stored as ordinary database records. Browser dictation may send audio to the browser provider. The app stores no audio. The model provider receives conversation context. There is no app conversation quota. Provider charges and hosting limits still apply.

Use Settings to remove a key. A lost encryption secret requires affected learners to clear their settings and re-enter keys. Avoid logging request bodies. Restore the database from a Neon backup if needed and verify migrations against the restored instance before switching the production URL.

## Users dashboard

The optional `ADMIN_EMAIL_HASH` contains the SHA-256 hex digest of the trimmed lowercase owner email. Set it in Vercel Production and `.env.local`. Generate it with `printf %s 'owner@example.org' | shasum -a 256 | cut -d' ' -f1`. Only a signed-in account with a matching Google-verified email can open /users. Leave it unset to disable the dashboard.

Migration 0007 adds accounts independently of practice profiles. The first sign-in after rollout registers each user. Existing sessions require a fresh sign-in. The dashboard lists email, first sign-in and latest activity in Berlin time. The browser signals trusted clicks, key presses, touch and wheel input without sending event contents. Activity updates are batched within a minute. Idle tabs do not send periodic updates. Refresh to see recent changes.

### Vercel usage and performance

Enable Web Analytics and Speed Insights in the Vercel project and deploy. Both components run only on Vercel. The app removes query strings, anchors and session IDs from event URLs and sends no custom practice events.
