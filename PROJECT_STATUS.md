# IntakeAI 3.0 · Staging status

**Branch** `feature/intake-3-cloudflare-supabase`

**Verified implementation** `e84b65a`

**Production cutover** Pending. The public v2.5 demo and main branch are unchanged.

## Verified

- [Application CI](https://github.com/spqr2024/ai-client-intake-platform/actions/runs/52934504202) passed backend, frontend, audits, migrations, Docker and Chromium/WebKit showcase checks.
- [Cloudflare gateway CI](https://github.com/spqr2024/ai-client-intake-platform/actions/runs/52934504197) passed a Linux workerd run with PostgreSQL 17, static build, queue delivery, duplicate receipts, gateway authorization and browser navigation.
- Local backend suite passed 294 tests. Five Worker tests passed. The isolated PostgreSQL rehearsal copied 20 tables containing 12 synthetic leads, rejected a second import and passed readiness in the private schema.
- Local browser checks exercised the sign-in form, lead detail, operations page at 320, 390, 768 and 1440 px, chat startup and streaming. Windows workerd failed at startup, so the Windows browser run used a Node HTTP adapter. The Linux workflow exercised workerd directly.
- Supabase credentials, storage and Telegram/AI HTTP responses were simulated in contract tests. Free routing, provider rejection, queue errors, retrying an outgoing message without repeating a command and role checks have automated coverage.

## Remaining acceptance

Connect Cloudflare and a fresh Supabase project, provision an HTTPS FastAPI origin, and configure a staging Telegram bot and OpenRouter key. Confirm live staff login, private upload/download, AI response and Telegram reply. Verify the old data source and original attachments, rehearse backups and restore, then agree on cutover and rollback. No provider account, production webhook or live records have been changed.

See [the deployment guide](docs/CLOUD.md). The static portfolio demo does not represent production service health.
