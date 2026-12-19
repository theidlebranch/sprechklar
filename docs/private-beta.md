# Private beta on Vercel

Use a separate Neon database for the beta. Keep local history, model keys and vocabulary exports on your machine. No Anki service or audio bucket is needed.

## Set up the deployment

1. Create a Neon database. Copy its direct connection string with TLS for migrations. In a fresh terminal at the project root, run the following in zsh. The prompt hides the URL. This applies all checked-in migrations including 0006.
   ```sh
   read -rs 'NEON_DIRECT?Neon direct URL: '
   DATABASE_URL="$NEON_DIRECT" node --import tsx scripts/migrate.ts
   unset NEON_DIRECT
   ```
2. Create a Vercel Next.js project with Node 24, pnpm and the standard build command. Reserve a stable production domain. Keep preview environments separate. Include the Drizzle migrations and pnpm lockfile in the deployment source.
3. Create a Google OAuth web client. Set the authorized redirect URI to `https://YOUR-DOMAIN/api/auth/callback/google`. If the consent screen is in testing, add the invited Google accounts as test users. Use the verified primary email Google returns for each account.
4. Set the following production variables in Vercel. The local worksheet `.env.beta.local` is ignored by Git and Vercel. Keep a secure backup of both secrets. Never paste them in chat or commit them.

| Variable | Value |
| --- | --- |
| APP_MODE | hosted |
| DATABASE_URL | Neon pooled Postgres URL with TLS |
| AUTH_GOOGLE_ID | Google web client ID |
| AUTH_GOOGLE_SECRET | Google web client secret |
| AUTH_SECRET | Independent random secret, generated with openssl rand -hex 32 |
| BETA_EMAILS | Comma-separated verified Google emails. Empty denies everyone. |
| MODEL_SETTINGS_ID | Stable unique deployment ID |
| MODEL_SETTINGS_ENCRYPTION_KEY | Separate 32-byte hex secret from openssl rand -hex 32. Changing it makes stored provider keys unreadable. |

5. Deploy or redeploy after changing variables. Use the stable domain for sign-in. Vercel Deployment Protection, if enabled, also needs to allow testers to reach the Google login.
6. In a private window, verify that Today asks for Google and an uninvited account is refused. Sign in with an invited account, open Settings and test and save a personal OpenRouter key. Return to Today, finish a conversation, and reopen its report from History. Verify a second account starts with empty history and no key, cannot open the first report, and can practise with its own key. Test sign-out and removal from the invite list.

## Data and limits

Google subject IDs identify learners. Invitations are checked at sign-in and on session reads. Removing an invitation takes effect on the next request after redeploy and leaves the learner's data in Neon. Use the same production secrets across redeploys. The app encrypts provider keys. Submitted messages, reports and progress are stored as ordinary database records. Browser dictation may send audio to the browser provider. The app stores no audio. The model provider receives conversation context. There is no app conversation quota. Provider charges and hosting limits still apply.

Use Settings to remove a key. A lost encryption secret requires affected learners to clear their settings and re-enter keys. Avoid logging request bodies. Restore the database from a Neon backup if needed and verify migrations against the restored instance before switching the production URL.
