# In-app feedback service

The app's feedback form is separate from character storage. It sends only the report fields, app version, platform and browser user-agent to a Supabase Edge Function. It never reads or uploads character sheets, campaign notes, backups, screenshots, or dice history.

## Supabase project

- Project: `adrik-companion-feedback`
- Region: London (`eu-west-2`)
- Project ref: `fzqtjjmjdttyiyhtyaqe`
- Function: `https://fzqtjjmjdttyiyhtyaqe.supabase.co/functions/v1/submit-feedback`

The database tables have RLS enabled and direct access revoked. The public app key can invoke only the Edge Function; the function uses a server-side key for private inserts. JWT verification is disabled because testers do not sign in; the function validates input, checks exact allowed origins, uses a honeypot and applies a five-report-per-24-hour IP limit using a keyed HMAC hash. Raw IP addresses are not stored.

The app sends `content-type`, `apikey`, and `authorization`. The checked-in `feedback-service/worker.js` is the repository request contract: it fails closed when `IP_HASH_SECRET` or `FEEDBACK_DB` is missing, hashes the client IP with HMAC-SHA-256, and allows those request headers. That file stores reports through a `FEEDBACK_DB.prepare` binding and does not use a Supabase client, so it is not a copy of the deployed Edge Function. `schema.sql` is the table shape. A later check could not open `fzqtjjmjdttyiyhtyaqe.supabase.co` from the review environment, so the live function still needs a dashboard comparison before tester submissions.

## Required function secrets

In Supabase Dashboard → Edge Functions → Secrets, configure:

- `ALLOWED_ORIGINS`: `https://localhost,capacitor://localhost,http://127.0.0.1:4321` plus the exact production website origin if the web app is hosted.
- `IP_HASH_SECRET`: a newly generated, long random secret. Do not use a password or commit it.
- `RESEND_API_KEY`: API key from Resend, stored only as a function secret.
- `FEEDBACK_NOTIFY_EMAIL`: `Sheard8@hotmail.com`.
- `FEEDBACK_FROM_EMAIL`: a sender address on a domain verified in Resend.

Supabase supplies the project URL and server-side secret key to Edge Functions. Never put a service-role/secret key in the app or repository. The publishable key embedded in the app is designed for public client use; database tables remain inaccessible to it.

Email notifications are best-effort. A report is stored first; if email delivery fails, the report remains in the private database. The function marks successful notifications in `notification_sent_at`.

## Deployment and verification

The `submit-feedback` Edge Function is deployed. The client form is connected to its HTTPS endpoint. Before enabling tester submissions, set the required secrets above, then submit a test report from a real Android build and confirm:
1. A row appears in the private `public.feedback` table.
2. A notification arrives at the configured recipient.
3. No character/campaign data is included in the row or email.
4. Requests from an unlisted origin are rejected and the per-IP limit is enforced.

The function requires a server-side secret key and `IP_HASH_SECRET`; without them it fails closed with a service-unavailable response. If Resend secrets are absent, reports can still be stored but email notifications will not be sent.

## Privacy and operations

- No user account is required. Contact email is optional.
- The form asks testers not to include passwords, private character information, or other sensitive data.
- No character or campaign data is attached automatically.
- Reports are private. Do not expose the database or create public GitHub issues from unreviewed submissions.
- Configure a retention period and delete reports that are no longer needed.
- The initial version supports text reports only; screenshots and a private report-management dashboard are not included.
