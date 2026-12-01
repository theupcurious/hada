# Hada

Hada (하다, "to do") is an AI assistant that does the work and hands back a finished doc. You describe a task (research, a plan, a comparison, a weekly brief), and Hada searches, reads, and writes the result into your Docs, with its sources listed.

Under the hood it is a multi-channel assistant app built around an in-app agent loop. It supports web chat, Telegram, scheduled runs, long-term memory, an internal topic-segmentation layer for long threads, a docs workspace, **Spaces** (specialized assistants per topic, each with its own conversation, identity, memory scope, and tool permissions), usage-metered plans with Stripe billing, and a dashboard/settings control surface.

Live site: [heyhada.com](https://heyhada.com) · Contact: hello@heyhada.com

## Stack

- Next.js 16 (App Router), React 19, TypeScript
- Supabase Auth + Postgres + RLS
- Local agent runtime in `src/lib/chat/agent-loop.ts`
- Registry-based tools in `src/lib/chat/tools/`
- Shared orchestration in `src/lib/chat/process-message.ts`
- Tailwind CSS v4 with the "Paper & Ink" theme: warm `zinc-*` neutrals, vermilion `brand-*` accent, Fraunces display serif
- Stripe (subscriptions) for paid plans
- Deployed on Railway (`main` auto-deploys)

## Implemented Capabilities

- Task-first landing page (`/`): type a task, press **Start task**, and it carries through sign-up into chat (`src/lib/pending-task.ts`). It also has openable sample results, plan cards, and Privacy (`/privacy`) and Terms (`/terms`) pages
- Streaming chat over SSE (`/api/chat`) with a live work log of what the assistant is searching and reading
- Source tracking per run (`src/lib/chat/sources.ts`): pages that couldn't be opened are shown under the reply with the reason, and Docs list each source with its site and date
- Explicit date handling: a month or season without a year resolves to its next occurrence, and the reply says which year it assumed
- Regeneration of assistant messages (via `/api/chat` + `regenerateAssistantMessageId`)
- Background job queue for long requests (`background_jobs`, `background_job_events`)
- Tool call traces, step/plan traces, and delegation traces in chat UI
- Spaces (`projects`): a specialized assistant per topic — its own conversation, persona (emoji/color), instructions, starter suggestions, scoped memory, and a per-space tool allowlist
- One conversation per `(user, Space)` — a default **General** space plus one thread per Space — each with internal topic segments (`conversation_segments`)
- Ranked context retrieval across active-segment recency, segment summaries, long-term memories, and durable segment artifacts
- Long-term memory (`user_memories`) with semantic recall + text fallback
- Documents workspace (`/docs`) with markdown editor, foldering, upload, share links, and an LLM-maintained personal wiki
- Durable long-form outputs stored as segment artifacts (`segment_artifacts`)
- Smart card rendering (`comparison` as pros/cons or a side-by-side table, `steps`, `checklist`)
- Follow-up suggestions after web chat responses
- Google integration (OAuth): Calendar (list/create/update/delete), Gmail (search/read/draft/send-with-approval), and Drive (read-only search/read)
- Multimodal text ingest: upload PDF / Word / Excel / CSV / text files in chat (parsed to text server-side)
- Telegram account linking and webhook-based chat
- Scheduled tasks (`once`, `recurring`) processed by `/api/cron`
- Workflows (`/workflows`): templated, Space-scoped automations over `scheduled_tasks` — friendly schedules, a Space picker, per-workflow run history, and manual **Run now**; both triggers share one execution path with an atomic DB claim (`claim_workflow_execution`) so a workflow can't double-run
- Space-scoped scheduling (proactivity): a workflow runs as its Space's assistant (its instructions, scoped memory, tools, conversation), delivered to Telegram labeled with the Space
- Usage metering and plan quotas (`usage_events`, `src/lib/usage/`): every assistant run (message sent, regenerated answer, or workflow run) counts as one message, with a hidden token cap per plan. Checks run in `processMessage`, so web, Telegram, workflows, and background jobs are all covered. They fail closed, and admins are exempt
- Stripe billing (`src/lib/billing/`): Checkout and the customer portal from Settings, with a signed webhook (`/api/webhooks/stripe`) that syncs the subscription to the user's plan
- Dashboard APIs for activity, analytics, tasks, and memories
- App locale support for `en`, `ko`, `ja`, and `zh`, with per-turn language override based on the latest user message

## Tooling

Current registered tools:

- `save_memory`, `recall_memory`
- `web_search`, `web_fetch`
- `schedule_task`
- `plan_task`, `delegate_task`
- `render_card`
- `list_documents`, `read_document`, `create_document`, `update_document`, `search_documents`, `delete_document`
- `mcp_call`
- `list_calendar_events`, `create_calendar_event`, `update_calendar_event`, `delete_calendar_event`
- `gmail_search`, `gmail_read`, `gmail_draft`, `gmail_send` (Google; `gmail_send` is high-risk → approval flow)
- `drive_search`, `drive_read` (Google, read-only)

## Plans

Limits live in `PLAN_LIMITS` (`src/lib/usage/plans.ts`) and are placeholders until there is real usage data:

| Plan | Messages / month | Active workflows |
| --- | --- | --- |
| Free | 100 | 1 |
| Plus (`paid` tier) | 1,500 | 5 |
| Pro | 5,000 | 20 |

Prices are set in Stripe, not in code. The landing page shows Plus and Pro as "Coming soon". Upgrade buttons in Settings only appear when `STRIPE_SECRET_KEY` and both price ids are set.

## Tool permissions

A Space can restrict which of these an assistant may use via its `tool_allowlist` (`ToolRegistry.getAvailable`). Core tools (`save_memory`, `recall_memory`, `plan_task`, `delegate_task`, `render_card`) are always available and cannot be gated.

## Quick Start

### 1. Prerequisites

- Node.js `>=20.9.0`
- npm
- Supabase project
- At least one LLM API key

### 2. Install

```bash
npm install
```

### 3. Configure env

```bash
cp .env.local.example .env.local
```

Required:

- `NEXT_PUBLIC_APP_URL`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `LLM_PROVIDER`
- `LLM_API_KEY` (or provider-specific `<PROVIDER>_API_KEY`)

Supported providers in code:

- `openrouter`, `minimax`, `openai`, `anthropic`, `gemini`, `kimi`, `deepseek`, `groq`, `mimo`

Optional:

- `LLM_MODEL`, `LLM_BASE_URL`
- `EMBEDDING_API_KEY`, `EMBEDDING_BASE_URL`, `EMBEDDING_MODEL`
- `ADMIN_USER_EMAILS` or `ADMIN_EMAILS`: admins get the per-user provider/model settings and are exempt from plan quotas. Quotas fail closed, so set this or the operator can be locked out too
- `STRIPE_SECRET_KEY`, `STRIPE_PRICE_PLUS`, `STRIPE_PRICE_PRO`, `STRIPE_WEBHOOK_SECRET` (billing; use test-mode keys until you go live. The webhook refuses requests without its secret)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` (required if the bot is enabled — the webhook fails closed)
- `INTEGRATION_ENCRYPTION_KEY` (required for Google — encrypts stored OAuth tokens; `openssl rand -base64 32`)
- `SEARCH_PROVIDER`, `SEARCH_API_KEY`, `TAVILY_API_KEY`, `BRAVE_API_KEY`, `SERPAPI_API_KEY`
- `CRON_SECRET` (required — `/api/cron` fails closed)

### 4. Run migrations

Fresh install:

- Run [schema.sql](supabase/schema.sql) once in Supabase SQL Editor.

Existing database upgrades:

- Apply all files in `supabase/migrations` in filename order. Current chain:

1. `001_initial_schema.sql`
2. `002_add_user_permissions.sql`
3. `004_agent_and_telegram.sql`
4. `005_agent_runs.sql`
5. `006_background_jobs.sql`
6. `007_memory_embeddings.sql`
7. `008_messages_update_policy.sql`
8. `009_default_openrouter_provider.sql`
9. `010_documents.sql`
10. `011_agent_runs_delete_policy.sql`
11. `011_document_shares.sql`
12. `012_conversation_segments.sql`
13. `013_memory_classes.sql`
14. `014_segment_artifacts.sql`
15. `015_conversation_segments_rls.sql`
16. `016_projects.sql`
17. `017_project_conversations.sql`
18. `018_space_instructions_and_scoped_memory.sql`
19. `019_space_persona.sql`
20. `020_space_suggestions.sql`
21. `021_space_tool_allowlist.sql`
22. `022_scheduled_task_spaces.sql`
23. `023_workflow_execution_claims.sql`
24. `024_rate_limits_and_share_expiry.sql`
25. `025_usage_events.sql` (required: quotas fail closed without it)
26. `026_billing.sql`

Important:

- `supabase/schema.sql` is for brand-new databases only.
- Existing databases should keep using incremental migrations.
- `014_segment_artifacts.sql` depends on `012_conversation_segments.sql` and is not a standalone migration.
- If you apply migrations manually in Supabase SQL editor, preserve the repo order above.
- After adding a migration, regenerate `schema.sql` with `npm run db:schema`.

### 5. Run app

```bash
npm run dev
```

Open:

- `http://localhost:3000/`
- `http://localhost:3000/chat`
- `http://localhost:3000/projects`
- `http://localhost:3000/docs`
- `http://localhost:3000/settings`
- `http://localhost:3000/workflows`
- `http://localhost:3000/activity`

## Verification

```bash
npm run lint
npm run test
npm run build
```

## API Surfaces

- `POST /api/chat` - SSE chat + background-job enqueue path
- `POST /api/chat/confirm-action` - approve or reject a high-risk tool call (e.g. `gmail_send`)
- `POST /api/attachments/extract` - parse an uploaded file to text
- `GET /api/background-jobs/[id]` - poll queued job events/results
- `POST /api/background-jobs/[id]/run` - run a queued job
- `GET /api/conversations/messages` - paginated message history
- `GET /api/conversations/segments` - topic segments for the current conversation
- `DELETE /api/conversations` - clear current chat conversation + web run activity
- `POST /api/messages/[id]/feedback` - thumbs up/down metadata
- `GET|POST /api/documents`, `GET|PATCH|DELETE /api/documents/[id]`
- `POST|DELETE /api/documents/[id]/share`
- `GET /api/documents/by-title`
- `GET /api/shared/documents/[shareId]`
- `GET /api/search` - in-app search
- `GET /api/tools` - tool manifests + integration connection status
- `GET|POST /api/projects`, `GET|PATCH|DELETE /api/projects/[id]` - Spaces (list/create, and a Space with its documents + segments)
- `GET /api/dashboard/activity`
- `GET /api/dashboard/analytics`
- `GET|POST /api/dashboard/memories`, `PATCH|DELETE /api/dashboard/memories/[id]`
- `GET /api/dashboard/tasks`, `PATCH|DELETE /api/dashboard/tasks/[id]`, `GET /api/dashboard/tasks/[id]/runs`, `POST /api/dashboard/tasks/[id]/run` (runs in the workflow’s Space with a database claim preventing overlapping execution)
- `GET /api/usage` - this month's usage against the plan
- `POST /api/billing/checkout`, `POST /api/billing/portal` - Stripe Checkout and customer portal
- `GET /api/auth/me`, `GET /api/auth/google/authorize`, `GET /api/auth/google/callback`
- `GET|DELETE /api/integrations/google`
- `GET|POST /api/integrations/telegram/link`
- `GET /api/openrouter/models`
- `GET /api/debug/context` - admin-only context/memory/segment inspection
- `GET /api/health`
- `POST|GET /api/cron`
- `POST /api/webhooks/telegram`
- `POST /api/webhooks/stripe` - subscription sync (signature-checked)

## Notes

- Long requests are classified in `src/lib/chat/runtime-budgets.ts` and may be queued into `background_jobs`.
- Ranked context retrieval is enabled by default and can be disabled with `HADA_ENABLE_RANKED_CONTEXT_RETRIEVAL=0`.
- Hada uses one conversation per `(user, Space)` — a default General conversation plus one per Space; Telegram and cron use General unless a run is Space-scoped (a workflow tied to a Space). Prompt assembly is no longer purely flat-recency based.
- Tool permissions are enforced by `DEFAULT_POLICY` in `src/lib/chat/tool-permissions.ts` (per-source via `policyForSource`). External tool output is wrapped as untrusted content; see `docs/SECURITY-REVIEW.md`.
- Provider/model user overrides are only applied for admin emails (`ADMIN_USER_EMAILS` / `ADMIN_EMAILS`).
- `render_card` currently supports only `comparison` (pros/cons items, or `{aspect, values}` rows with `options` for a side-by-side table), `steps`, and `checklist`.
- Schedule/table cards render in UI when card payloads exist in `messages.metadata.cards`; they are not automatically generated by `web_search` today.

## Docs

Reference:

- `docs/ARCHITECTURE.md` — runtime, agent loop, Spaces, Workflows, UI surfaces
- `docs/DATABASE.md` — schema, migration chain, RPCs, RLS
- `docs/SETUP.md` — local setup and environment
- `docs/SECURITY-REVIEW.md` — threat model, tool permissions, untrusted-output handling
- `docs/PROMPT_GUIDE.md` — writing effective prompts for Hada's runtime
- `docs/PRODUCT_DESIGN_AND_DEVELOPMENT_PROCESS.md` — product rationale and process

Audit / point-in-time (not living reference):

- `docs/APP-IMPROVEMENT-CHECKLIST.md` and `docs/APP-IMPROVEMENTS-{1-3,4-7,8-10}.md` — the Sept 2026 improvement pass. Their evidence links point at `ux-audit-output/`, which is not committed, so those links only resolve in the working tree where the audit ran.
