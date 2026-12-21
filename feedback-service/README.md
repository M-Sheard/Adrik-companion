# In-app feedback service

The app's feedback form is deliberately separate from character storage. It sends only the report fields, app version, platform and browser user-agent to a separately operated endpoint. It never reads or uploads character sheets, campaign notes, backups, screenshots, or dice history.

## Client configuration

Set `VITE_FEEDBACK_ENDPOINT` to the deployed Worker URL in the build environment. If it is absent, the app displays the feedback form as unavailable rather than pretending reports can be delivered.

## Cloudflare Worker deployment

1. Create a Cloudflare D1 database named `adrik-feedback`.
2. Apply `schema.sql` to that database.
3. Create a Worker using `worker.js` as its entry point and bind the D1 database as `FEEDBACK_DB`.
4. Set `ALLOWED_ORIGINS` to the exact hosted web-app origin(s) plus the Capacitor WebView origin(s) used by the Android/iOS builds (commonly `https://localhost` and/or `capacitor://localhost`), comma-separated. Confirm the actual `Origin` header on each target; do not use a wildcard.
5. Set `RESEND_API_KEY` and `FEEDBACK_NOTIFY_EMAIL` as Worker secrets/variables. Verify a sender domain with Resend and set `FEEDBACK_FROM_EMAIL` to that sender.
6. Deploy the Worker, then set `VITE_FEEDBACK_ENDPOINT` to its HTTPS URL in the app build environment and rebuild.

The Worker stores reports in a private D1 database and sends an email notification when Resend is configured. The database remains the source of truth if email delivery is unavailable. The Worker applies a five-report-per-IP-per-day limit and stores only a one-way hash of the IP address for that limit. It does not persist the raw IP.

## Privacy and operations

- No user account is required. Contact email is optional.
- The form asks testers not to include passwords, private character information, or other sensitive data.
- No character or campaign data is attached automatically.
- Reports are private in D1. Do not expose the database or create public GitHub issues from unreviewed submissions.
- Configure a retention period and delete reports that are no longer needed.
- The initial version supports text reports only; screenshots and a private report-management dashboard are not included.
- Email notifications are best-effort. Check the D1 database if an expected notification is missing.

## Local development

Without `VITE_FEEDBACK_ENDPOINT`, submission is disabled and the UI explains why. For a local end-to-end test, deploy a staging Worker with a separate D1 database and allow the local Vite origin explicitly.
