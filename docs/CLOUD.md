# IntakeAI 3.0 · Cloudflare and Supabase

The GitHub Pages showcase uses fictional data. It stays independent of this deployment. The cloud application stores real enquiries.

![Administrator integration checks with local test data](images/integrations-v3.png)

## Service boundaries

| Component | Responsibilities |
| --- | --- |
| Cloudflare Worker and static assets | Exported Next.js application, same-origin API, authenticated Telegram ingress, queue consumer and hourly receipt cleanup |
| FastAPI origin | Application permissions, scoring, AI calls, Telegram commands, CRM, knowledge base, emails, notifications, reminders and chat streams |
| Supabase | PostgreSQL in a private schema, optional verified password sign-in and private object storage |
| OpenRouter | Free routing by default when selected. The provider receives prompt data. Use synthetic records in staging. |

A persistent Python process is still required. Use a separate staging instance of the existing API or a machine you control behind a stable HTTPS endpoint. A named Cloudflare Tunnel can forward to localhost:8000 if you have a domain. Quick Tunnels do not support SSE. A sleeping origin delays replies and interrupts live CRM access. A queue buffers updates only within its retry and retention limits. Check quotas before onboarding real clients.

## 1. Set up an isolated staging project

1. Create a new Supabase Free project. Run [bootstrap.sql](../supabase/bootstrap.sql) in the SQL editor. Keep the intake schema out of exposed API schemas. Verify the bucket is private and has no public read policy. Use a minimally privileged server database role with access and DDL rights only in intake.
2. From Connect, use a direct PostgreSQL URL or the session pooler on port 5432 with TLS. URL-encode the password. Transaction pooling on port 6543 is incompatible with this deployment's search path. The server verifies the schema before creating tables.
3. Copy the root .env.example to .env locally or configure the origin's private environment. Never ship this file with frontend assets. Use a separate random value for each secret. Generate each with `python -c "import secrets; print(secrets.token_hex(32))"`.

| Origin variable | Value |
| --- | --- |
| ENVIRONMENT, DEMO_MODE, DEBUG | production, false, false |
| DATABASE_URL, PRIVATE_SCHEMA | Supabase connection URI, true |
| PUBLIC_APP_URL, CORS_ORIGINS | Exact HTTPS Worker URL without a trailing slash |
| ORIGIN_SECRET, JWT_SECRET, ADMIN_PASSWORD | Three independent secrets |
| ADMIN_EMAIL | Controlled staff email |
| SUPABASE_URL, SUPABASE_BUCKET | Project URL, intake-attachments |
| SUPABASE_STORAGE_KEY | Server-only secret key with private object access |
| SUPABASE_AUTH, SUPABASE_PUBLISHABLE_KEY | true and the project's publishable key for Supabase sign-in |
| AI_PROVIDER, AI_MODEL, OPENROUTER_API_KEY | openrouter, openrouter/free and the server-side key |
| OPENROUTER_FALLBACK | true enables a single free-router retry for a pinned :free model after a transient failure. Auth failures never trigger a second provider. |
| TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, TELEGRAM_WEBHOOK_SECRET | Staging BotFather credential, manager chat ID and a separate random secret |
| REDIS_URL | Optional shared cache and notification queue. Without Redis, run one process. Local notification tasks may be lost across restarts. |

Supabase Auth checks verified email and password before issuing application sessions. Invite each staff member in Supabase and provision the same email in the application. Disable public signup. Roles and workspace membership remain in the application. Use Supabase to reset passwords. When Supabase Auth is disabled, local credentials apply. Supabase Auth and storage can be enabled independently.

## 2. Rehearse data transfer before starting the API

Skip this step for a fresh installation. For migration, stop writes to the source, take an independent backup and use a frozen **copy** of v2.5. Set SOURCE_DATABASE_URL and SOURCE_UPLOADS privately in the shell. Target DATABASE_URL must point to a different, empty intake schema. Run from backend after installing requirements.

```sh
python -m app.import_v25
python -m app.import_v25 --apply
```

The first command validates table presence and attachment sizes and counts records. The second creates tables in one transaction, copies records in dependency order, verifies counts, advances serial sequences and checks uploaded bytes. The source is read-only. Storage writes are outside the database transaction. A failed run can leave objects behind. Use an empty staging bucket for a retry. The importer refuses existing application tables. Keep an encrypted backup of original uploads and database separately. Retain the old system until acceptance. Rotate application session secrets at cutover.

For recurring backups run pg_dump with a protected libpq service profile and store the resulting archive outside the repository. Export the private bucket separately. Restore to a scratch project and check record counts, attachments and role isolation before relying on a backup.

```sh
pg_dump --dbname=service=intake_backup --schema=intake --format=custom --no-owner --file=intake.dump
pg_restore --list intake.dump
```

## 3. Start the origin and build the Worker

Use Python 3.12 and Node 22 or newer. Start the origin with the same dependencies as the Docker backend.

```sh
cd backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

On a managed host, bind to 0.0.0.0 and its assigned port. Never expose a development origin. Readiness is at /health/ready. All application routes require the Worker secret when configured. Keep the existing production bot disconnected from staging.

From a second shell, set NEXT_PUBLIC_SITE_URL to the Worker URL and NEXT_PUBLIC_EDGE to 1 before building. On PowerShell use `$env:NEXT_PUBLIC_EDGE="1"`. Do not set this flag for the standalone Next.js build.

```sh
cd frontend
npm ci
npx next build
cd ../edge
npm ci
npm test
npx wrangler deploy --dry-run
npx wrangler login
npx wrangler whoami
```

Select the correct account. Check the Worker name and queue names in wrangler.jsonc. Use unused names. Provision the two queues once. Store the origin URL and shared secrets using hidden prompts. The origin URL must be the FastAPI HTTPS root, never the Worker itself. Use the exact same ORIGIN_SECRET and TELEGRAM_WEBHOOK_SECRET as the origin. Do not give the Worker a bot token, AI key or database credential.

```sh
npx wrangler queues create intake-v3-inbox
npx wrangler queues create intake-v3-failed
npx wrangler secret put API_ORIGIN
npx wrangler secret put ORIGIN_SECRET
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
npx wrangler deploy
```

## 4. Acceptance and rollback

- Verify /health/ready, sign in, open /admin/integrations and check database status. Select **Run live checks** for getMe, getWebhookInfo and one short AI request. An unregistered bot will report a webhook issue until registration.
- For the **staging bot only**, run `python -m app.telegram_bot set-webhook https://YOUR-WORKER` from backend, then `python -m app.telegram_bot info`. The secret must match. This replaces that bot's previous endpoint. Pending updates are preserved.
- From a manager account, send /help and a free-text question. From a separate test account, finish an interview. Verify one lead, the score, the attachment, pipeline movement and the reply. Inspect the dead-letter queue and delivery errors. A successful webhook acknowledgement alone proves enqueueing only.
- Queue messages can arrive out of order. Successful update IDs are retained for seven days. Replies are retried from the database after a send failure. There is no exactly-once guarantee across a process crash or a delivery whose acknowledgement was lost.
- Switch production only after fresh backup, controlled write freeze, final data verification and acceptance. For rollback, pause new writes and reconcile new leads before restoring routes and registering the previous webhook with its original secret. Never run polling and a webhook on the same bot.

## Verification

Run the existing backend pytest suite, frontend Vitest and edge Node tests. The Cloudflare gateway workflow exercises a local Linux workerd instance against a disposable PostgreSQL service. External APIs use fixtures in CI. Provider credentials and production routing require a separate live acceptance run.
