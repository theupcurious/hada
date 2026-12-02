# API Reference

All routes live under `src/app/api/`. Unless noted, routes require a signed-in Supabase session and act only on the caller's own rows. Row-level security is enabled on every table as a second line of defence.

## Chat and runs

- `POST /api/chat` — SSE chat stream; long requests are queued as background jobs (see `src/lib/chat/runtime-budgets.ts`). Pass `regenerateAssistantMessageId` to regenerate a reply
- `POST /api/chat/confirm-action` — approve or reject a high-risk tool call (e.g. `gmail_send`)
- `POST /api/attachments/extract` — parse an uploaded PDF / Word / Excel / CSV / text file to text
- `GET /api/background-jobs/[id]` — poll a queued job's events and result
- `POST /api/background-jobs/[id]/run` — run a queued job
- `GET /api/conversations/messages` — paginated message history
- `GET /api/conversations/segments` — topic segments for the current conversation
- `DELETE /api/conversations` — clear the current conversation and its web run activity
- `POST /api/messages/[id]/feedback` — thumbs up / down

## Documents

- `GET|POST /api/documents`, `GET|PATCH|DELETE /api/documents/[id]`
- `POST|DELETE /api/documents/[id]/share` — create or revoke a share link
- `GET /api/documents/by-title`
- `GET /api/shared/documents/[shareId]` — public read of a shared document (no session)

## Spaces, search and tools

- `GET|POST /api/projects`, `GET|PATCH|DELETE /api/projects/[id]` — Spaces, with their documents and segments
- `GET /api/search` — in-app search
- `GET /api/tools` — tool manifests and integration connection status

## Dashboard

- `GET /api/dashboard/activity`
- `GET /api/dashboard/analytics`
- `GET|POST /api/dashboard/memories`, `PATCH|DELETE /api/dashboard/memories/[id]`
- `GET /api/dashboard/tasks`, `PATCH|DELETE /api/dashboard/tasks/[id]`
- `GET /api/dashboard/tasks/[id]/runs`
- `POST /api/dashboard/tasks/[id]/run` — **Run now** for a workflow; runs in the workflow's Space, with a database claim (`claim_workflow_execution`) that prevents overlapping runs

## Usage and billing

- `GET /api/usage` — this month's usage against the plan
- `POST /api/billing/checkout`, `POST /api/billing/portal` — Stripe Checkout and customer portal

## Auth and integrations

- `GET /api/auth/me`
- `GET /api/auth/google/authorize`, `GET /api/auth/google/callback`
- `GET|DELETE /api/integrations/google`
- `GET|POST /api/integrations/telegram/link`
- `GET /api/openrouter/models`

## Machine-to-machine

These do not use a user session. Each one fails closed when its secret is unset.

- `POST|GET /api/cron` — runs due scheduled tasks; requires `CRON_SECRET`
- `POST /api/webhooks/telegram` — inbound Telegram updates; requires `TELEGRAM_WEBHOOK_SECRET`
- `POST /api/webhooks/stripe` — subscription sync; signature-checked with `STRIPE_WEBHOOK_SECRET`

## Operations

- `GET /api/health`
- `GET /api/debug/context` — admin-only inspection of context, memory and segments
