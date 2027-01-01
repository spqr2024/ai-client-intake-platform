# Portfolio operations

The static presentation and browser sandbox work independently of both Render services. Pages publishes only the site directory after successful checks. A live chat click checks the aggregate GET /health endpoint without cookies. The user can open the website immediately or switch to the sandbox. Readiness does not validate AI or Telegram.

## Hosted application

The existing deployment uses two Render services and Supabase PostgreSQL. The API builds from backend and starts with `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. The web service uses frontend/Dockerfile. Set NEXT_PUBLIC_API_URL to the full HTTPS origin **at build time**. Set PUBLIC_APP_URL and CORS_ORIGINS to the exact web origin. Keep administrator credentials and signing keys in private environment variables. Use production mode with demo seeding disabled for client work.

Use the Supabase session pooler on port 5432 with TLS. Provide DATABASE_URL only to the API. Create a dedicated login with USAGE and CREATE on a private schema outside the Data API. Set its default search_path to that schema and verify current_schema() as the application login before the first boot. Back up data before changing schemas. Keep the schema separate from any migration rehearsal. Do not reuse the live database as a blank staging target.

The existing render.yaml is an optional paid infrastructure example, independent of the portfolio deployment. No Redis server or paid model is required for the browser demo. Use the free OpenRouter route or local mock in development. Files on ephemeral instances can disappear on restart. Plan durable object storage before accepting client uploads.

## Checks and rollback

1. Check /health/live for version and /health/ready for the database connection.
2. Open a synthetic conversation, check the stream and verify persistence. A scripted fallback can still answer during provider failure.
3. Check startup logs for Telegram bot and webhook status. These probes read registration only. Confirm end-to-end delivery with /help from a test account. Use a separate bot and test manager chat for notification and acceptance exercises.
4. If a release fails, roll back the affected Render service to its previous working commit. Retain the working database URL. This release changes no database schema. Revert the application commit to restore the previous static site through CI.
