# Database Schema

## Overview

Hada uses Supabase Postgres (`public` schema) plus Supabase Auth (`auth.users`).

- App data is stored in `public.*` tables.
- Most app tables are protected with RLS.
- User ownership is typically enforced with `auth.uid() = user_id` (or conversation ownership for messages).
- Fresh installs can bootstrap the full schema from [schema.sql](../supabase/schema.sql).
- Existing databases should continue applying `supabase/migrations/*.sql` incrementally.

Current migration chain:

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
16. `016_projects.sql` — Spaces (`projects` table)
17. `017_project_conversations.sql` — `conversations.project_id` (a conversation per space)
18. `018_space_instructions_and_scoped_memory.sql` — `projects.instructions`, `user_memories.project_id`, drops `unique(user_id, topic)`, 5-arg `match_user_memories`
19. `019_space_persona.sql` — `projects.emoji`, `projects.color`
20. `020_space_suggestions.sql` — `projects.suggestions`
21. `021_space_tool_allowlist.sql` — `projects.tool_allowlist`
22. `022_scheduled_task_spaces.sql` — `scheduled_tasks.project_id` (Space-scoped tasks/workflows)
23. `023_workflow_execution_claims.sql` — `scheduled_tasks.execution_token`/`execution_started_at` + `claim_workflow_execution` RPC (atomic claim so manual "Run now" and cron can't double-run a workflow)
24. `024_rate_limits_and_share_expiry.sql` — `rate_limits` table + `check_rate_limit` RPC (per-user fixed-window limiter), `document_shares.expires_at`
25. `025_usage_events.sql` — `usage_events` ledger (one `run` row per assistant run, plus tokens/cost per LLM call, embedding, and web search), `get_usage_summary` RPC for quota checks, `guard_user_tier_change` trigger (only the service role can change `users.tier`)
26. `026_billing.sql` — Stripe billing columns on `users` (written only by the Stripe webhook) and `guard_user_tier_change` widened to block user edits to them
27. `027_briefing_posts.sql` — `briefing_posts` (one row per user per local day once the morning briefing is handled), service role only
28. `028_todos.sql` — `todos` (the user's to-dos, shown under "Needs you" in the sidebar and in the morning briefing), own-row RLS

## High-Level Relationships

```text
auth.users
   │ 1:1
   ▼
users ────────────────┬───────────────┬───────────────┬───────────────┬──────────────┬─────────────┬──────────────┐
                      │               │               │               │              │             │              │
                      ▼               ▼               ▼               ▼              ▼             ▼              ▼
                conversations    user_memories   scheduled_tasks  integrations   documents  telegram_link_tokens agent_runs
                      │               │                              │              │
                      │               │                              │              └────────────▶ document_shares
                      │               │
                      ▼               └────────────────────────────▶ conversation_segments
                   messages ───────────────▶ conversation_segments ────────────────▶ segment_artifacts
                      │
                      └─────────────────────────────▶ background_jobs ─────────────▶ background_job_events
```

## Tables

### `users`

Extends `auth.users` with profile + runtime config.

Key columns:

- `id uuid primary key references auth.users(id)`
- `email text not null`
- `name text`
- `avatar_url text`
- `tier text check (free|paid|pro)` — set by the Stripe webhook; `paid` is shown as "Plus"
- `stripe_customer_id` (unique when set), `stripe_subscription_id`, `subscription_status`, `current_period_end` — billing state (026), written only by the Stripe webhook
- `permissions jsonb`
- `settings jsonb`
- `created_at`, `updated_at`

`settings` currently stores runtime preferences such as:

- `llm_provider`, `llm_model`, `llm_fallback_model`
- `locale`, `timezone`
- `persona`, `custom_instructions`
- `onboarding_completed`
- `working_style` / `assistant_preferences` / `welcome_state`

`permissions` stores action modes (`direct`/`confirm`) for integration-sensitive actions.

### `conversations`

Conversation thread container.

- `id`
- `user_id`
- `project_id` (nullable FK to `projects`; migration 017) — the Space this conversation belongs to; `NULL` is the default **General** space
- `title`
- `compacted_through` (timestamp marker for conversation compaction)
- `created_at`, `updated_at`

Notes:

- One conversation per `(user, project)`: General (`project_id IS NULL`) plus one thread per Space. Within web usage a user has one General conversation.
- Internal topic separation within a conversation is handled by `conversation_segments`, not separate top-level user threads.

### `messages`

Conversation messages.

- `id`
- `conversation_id`
- `segment_id` (nullable FK to `conversation_segments`)
- `role` (`user`, `assistant`, `system`)
- `content`
- `metadata jsonb`
- `created_at`

Common `metadata` fields used in runtime/UI:

- `source` (`web`, `telegram`, `scheduled`)
- `runId`
- `type: "compaction"`
- `retrieval` (strategy, token estimate, hint metadata, ranked selections/source breakdown)
- `segmentSignal`
- `cards`
- `backgroundJob`
- `followUpSuggestions`
- `feedback`
- `gatewayError`
- `confirmation`

### `integrations`

Connected provider credentials/state.

- `id`
- `user_id`
- `provider` (`google`, `microsoft`, `telegram`)
- `access_token`
- `refresh_token` (nullable)
- `expires_at` (nullable)
- `scopes text[]`
- `created_at`, `updated_at`
- unique: `(user_id, provider)`

Notes:

- `google`: OAuth tokens/scopes
- `telegram`: linked chat ID is stored in `access_token` (no refresh/expiry)

### `user_memories`

Durable long-term memory entries.

- `id`
- `user_id`
- `topic`
- `content`
- `embedding vector(1536)` (nullable)
- `kind` (`profile`, `project`, `preference`, `archive`)
- `project_id` (nullable FK to `projects`; migration 018) — `NULL` = global (visible in every Space); set = scoped to that Space only
- `pinned boolean`
- `source_segment_id` (nullable FK to `conversation_segments`)
- `created_at`, `updated_at`
- unique: `idx_user_memories_user_project_topic` on `(user_id, coalesce(project_id, '000…000'::uuid), topic)` — migration 018 **dropped** the old `unique(user_id, topic)` (which collided a topic across Spaces) and treats a NULL `project_id` as a fixed sentinel so global topics stay unique per user

Current runtime use:

- Pinned/profile/preference memories are eligible for prompt-level global injection.
- Project/archive memories are primarily used by ranked context retrieval when relevant.
- Recall everywhere filters `project_id IS NULL OR project_id = <active space>`, so a Space sees its own memories plus globals, never another Space's.

### `conversation_segments`

Internal topic segments within a single conversation.

- `id`
- `conversation_id`
- `user_id`
- `status` (`active`, `closed`, `archived`)
- `title` (nullable)
- `summary` (nullable)
- `summary_embedding vector(1536)` (nullable)
- `topic_key` (nullable)
- `opened_at`
- `closed_at` (nullable)
- `last_active_at`
- `message_count`
- `metadata jsonb`

Key constraints and indexes:

- unique active segment per conversation: `idx_one_active_segment`
- lookup indexes on conversation, user, and `(conversation_id, status)`
- `metadata.project_id` tags a segment with its Space, so a Space transitively owns its segments and their `segment_artifacts`

### `segment_artifacts`

Durable long-form outputs tied to a conversation segment.

- `id`
- `segment_id`
- `conversation_id`
- `user_id`
- `source_message_id` (nullable)
- `assistant_message_id` (nullable)
- `kind` (`memo`, `analysis`, `summary`, `other`)
- `title`
- `summary`
- `content`
- `summary_embedding vector(1536)` (nullable)
- `metadata jsonb`
- `created_at`, `updated_at`

Used to persist research memos, analysis outputs, and other long responses so later retrieval can inject the artifact summary instead of replaying the entire original transcript.

### `scheduled_tasks`

Scheduled assistant runs. This is also the table behind **Workflows** (`/workflows`) — a workflow is a `scheduled_tasks` row created from a template.

- `id`
- `user_id`
- `type` (`once` | `recurring`)
- `cron_expression` (required for `recurring`; stored in UTC)
- `run_at` (required for `once`)
- `description` — the prompt the run executes
- `enabled`
- `last_run_at`
- `project_id` (nullable FK to `projects`; migration 022) — the Space the run executes in (its instructions, scoped memory, tool allowlist, and conversation). `NULL` = General. `ON DELETE SET NULL`
- `execution_token uuid` (nullable; migration 023) — set while a run is claimed
- `execution_started_at timestamptz` (nullable; migration 023) — claim time; a claim older than 10 minutes is considered stale and reclaimable
- `created_at`

Notes:

- Both triggers — cron and manual **Run now** (`POST /api/dashboard/tasks/[id]/run`) — go through `executeWorkflow`, which first calls the `claim_workflow_execution` RPC to take an atomic claim, so a workflow can't double-run across workers. See [ARCHITECTURE.md §9](ARCHITECTURE.md#9-workflows).

### `documents`

User docs for `/docs` workspace and chat context attachment.

- `id`
- `user_id`
- `title`
- `content` (default `''`)
- `folder` (nullable)
- `created_at`, `updated_at`

### `document_shares`

Share links for read-only document access.

- `id`
- `document_id`
- `user_id`
- `share_id` (UUID, unique)
- `created_at`
- `expires_at` (nullable; `null` = no expiry — added in 024, enforced by `GET /api/shared/documents/[shareId]`, which returns 410 once passed)

### `rate_limits`

Fixed-window request counters (migration 024). Service-role only — RLS is enabled with no policies, and rows are written exclusively through `check_rate_limit`.

- `key` (text, `"<rule>:<user_id>"`)
- `window_start` (timestamptz)
- `count`
- primary key `(key, window_start)`

### `projects`

User-facing **Spaces** — a specialized assistant per topic. The table keeps the internal name `projects` (migration 016); everything user-facing says "Spaces". See [ARCHITECTURE.md §8](ARCHITECTURE.md) for how these columns are used at runtime.

- `id`
- `user_id`
- `name`
- `folder` — binds the Space to `documents` with the same folder value
- `description` (nullable)
- `instructions` (nullable; migration 018) — injected into the system prompt as "Space instructions"
- `emoji` (nullable; migration 019) — identity glyph; NULL shows a colored dot
- `color` (nullable hex, e.g. `#14b8a6`; migration 019) — accent color
- `suggestions text[]` (nullable; migration 020) — empty-state starter prompts; NULL/`[]` = general starters
- `tool_allowlist text[]` (nullable; migration 021) — gateable tools the Space may use. `NULL` = unrestricted (all tools); `[]` = core essentials only; `[...]` = those tools plus the always-on core. Enforced in `ToolRegistry.getAvailable`
- `archived boolean`
- `created_at`, `updated_at`

Notes:

- RLS owner-scoped. A unique folder constraint surfaces as a friendly 409 on duplicate names.
- `NULL project_id` elsewhere (conversations, user_memories, segment metadata) is the default **General** space, not a real `projects` row.

### `telegram_link_tokens`

Short-lived tokens for Telegram account linking.

- `id`
- `user_id`
- `token` (unique)
- `expires_at`
- `used_at`
- `created_at`

### `agent_runs`

Per-run telemetry used by dashboard/activity.

- `id`
- `user_id`
- `conversation_id` (nullable)
- `source` (`web`, `telegram`, `scheduled`)
- `status` (`running`, `completed`, `failed`, `timeout`)
- `started_at`, `finished_at`
- `duration_ms`
- `input_preview`, `output_preview`
- `tool_calls jsonb`
- `error`
- `metadata` — JSONB; carries `project_id` (the Space this run belongs to) and, for a workflow run, `scheduled_task_id`. No schema change: Activity filters by Space and builds per-workflow history from these.
- `created_at`

### `briefing_posts`

Claimed by `postMorningBriefings` (`src/lib/briefing-server.ts`, run from `/api/cron`) before it posts the morning briefing into a user's General thread, so each user gets at most one per local day: a deleted briefing isn't posted again and overlapping cron runs can't double-post. Users with nothing to report are claimed too, so they aren't re-checked every tick. Without this table the cron posts no briefings.

- `user_id` (FK → `users.id`, `on delete cascade`)
- `day` (`date`, the user's local calendar date)
- `created_at`
- Primary key `(user_id, day)`

### `todos`

Things the user means to do. Added by the assistant with `add_todo` or from the sidebar, completed with `complete_todo` or the sidebar checkbox. Open ones (`completed_at` null) are listed under "Needs you" in the sidebar and in the morning briefing. Unlike `scheduled_tasks`, nothing runs at a set time. Until this migration is applied the app treats every user as having no to-dos.

- `id`
- `user_id` (FK → `users.id`, `on delete cascade`)
- `project_id` (nullable FK → `projects.id`, `on delete set null`; null = General)
- `title` (1–200 characters)
- `due_on` (`date`, nullable)
- `source` (`web`, `telegram`, `scheduled`, or `sidebar` when added by hand)
- `completed_at` (null while open)
- `created_at`

### `usage_events`

Usage ledger: one row per call that spends platform money. Written by `recordUsage` (`src/lib/usage/meter.ts`) via the service role; users can select their own rows. Attribution comes from an AsyncLocalStorage context opened by `processMessage`, so fire-and-forget work (memory extraction, segment summaries, follow-ups) is attributed too.

- `id`
- `user_id` (nullable — a call made outside a user context is still recorded, with a warning log)
- `agent_run_id` (nullable, `on delete set null`)
- `kind` (`run`, `llm`, `embedding`, `web_search`) — `run` rows are what the monthly message quota counts (users can delete `agent_runs`, so it can't be the counter)
- `purpose` (`chat`, `compaction`, `segment_summary`, `memory_extraction`, `follow_up`, `embedding`, `web_search`, `other`)
- `provider`, `model` (the model that actually answered, including fallbacks)
- `input_tokens`, `output_tokens`, `cached_tokens`
- `cost_usd` (provider-reported, currently OpenRouter only; null otherwise)
- `estimated` (true when the provider reported no usage, e.g. a stream stopped by the user — ~4 chars/token)
- `metadata jsonb` (`source`, `streamed`, `result_count`, …)
- `created_at`

### `background_jobs`

Queue records for long-form requests.

- `id`
- `user_id`
- `conversation_id`
- `user_message_id`
- `assistant_message_id`
- `source`
- `request_text`
- `status` (`queued`, `running`, `completed`, `failed`, `timeout`)
- `processing_token`
- `attempts`
- `started_at`, `finished_at`
- `last_error`
- `created_at`, `updated_at`

### `background_job_events`

Replayable event log for queued runs.

- `id`
- `job_id`
- `user_id`
- `seq` (unique per `job_id`)
- `event jsonb`
- `created_at`

## Database Functions

### `get_usage_summary(p_user_id uuid, p_since timestamptz)`

Added in `025_usage_events.sql`. Returns `runs`, `input_tokens`, `output_tokens`, `cost_usd` totals from `usage_events` since `p_since`. Executable by `service_role` only. Used by `src/lib/usage/quota.ts` (limits in `src/lib/usage/plans.ts`); quota checks fail closed if it errors, with admins (`ADMIN_USER_EMAILS`) exempt.

### `guard_user_tier_change()` (trigger on `users`)

Added in `025_usage_events.sql`, widened in `026_billing.sql`. The `users` update policy covers every column, so this `before update` trigger rejects changes to `tier`, `stripe_customer_id`, `stripe_subscription_id`, `subscription_status` or `current_period_end` when the caller's role is `authenticated` or `anon` (a user pointing their row at another customer id could otherwise open that customer's billing portal). The Stripe webhook (service role) and direct SQL may change them.

### `match_user_memories(...)`

Added in `007_memory_embeddings.sql`; **replaced by a 5-arg signature in `018_space_instructions_and_scoped_memory.sql`** (the old 4-arg version is dropped explicitly to avoid a PGRST203 overload ambiguity).

Arguments:

- `query_embedding vector(1536)`
- `match_user_id uuid`
- `match_project_id uuid default null` — the active Space; results are filtered `project_id is null or project_id = match_project_id` (Space memories + globals)
- `match_threshold float default 0.3`
- `match_count int default 20`

Returns nearest matches from `user_memories` with cosine similarity.

Used by the `recall_memory` tool before text fallback.

### `claim_workflow_execution(task_id, owner_id, claim_token, expected_last_run)`

Added in `023_workflow_execution_claims.sql`. `SECURITY DEFINER`, granted to `service_role` only (revoked from `anon`/`authenticated`) — so only a service-role client (cron and the Run-now route both use one) can claim.

Atomically claims a `scheduled_tasks` row: sets `execution_token`/`execution_started_at` and returns `true` only if the caller owns the task, `last_run_at` still matches `expected_last_run` (optimistic concurrency), and no live claim exists (`execution_token IS NULL` or the claim is older than 10 minutes). Returns `false` when another worker already holds it. `executeWorkflow` treats an RPC error as "migration 023 not applied" and surfaces an actionable message.

### `check_rate_limit(p_key, p_limit, p_window_seconds)`

Added in `024_rate_limits_and_share_expiry.sql`. `SECURITY DEFINER`, executable by `service_role` only. Atomically increments the counter for `p_key` in the current fixed window and returns `(allowed, remaining, reset_at)`. Occasionally deletes windows older than a day. Used by `src/lib/rate-limit.ts` on `/api/chat`, `/api/chat/confirm-action`, `/api/attachments/extract`, and `/api/integrations/telegram/link`; the app fails open (with a logged error) if the function is missing.

RLS is enabled on:

- `users`
- `conversations`
- `messages`
- `integrations`
- `user_memories`
- `conversation_segments`
- `segment_artifacts`
- `telegram_link_tokens`
- `scheduled_tasks`
- `agent_runs`
- `background_jobs`
- `background_job_events`
- `documents`
- `document_shares`
- `projects`
- `rate_limits` (no policies — service role only)
- `usage_events` (select own rows; inserts via service role only)
- `briefing_posts` (no policies — service role only)
- `todos`

Service-role server paths (cron/webhooks/background processing) bypass user RLS where appropriate.

## Indexes (from migrations)

```sql
create index idx_conversations_user_id on public.conversations(user_id);
create index idx_messages_conversation_id on public.messages(conversation_id);
create index idx_messages_created_at on public.messages(created_at);
create index idx_integrations_user_id on public.integrations(user_id);

create index idx_user_memories_user_updated on public.user_memories(user_id, updated_at desc);
create index idx_user_memories_embedding
  on public.user_memories using ivfflat (embedding vector_cosine_ops) with (lists = 100);

create unique index idx_one_active_segment
  on public.conversation_segments(conversation_id)
  where status = 'active';
create index idx_segments_conversation on public.conversation_segments(conversation_id);
create index idx_segments_user on public.conversation_segments(user_id);
create index idx_segments_status on public.conversation_segments(conversation_id, status);
create index idx_messages_segment on public.messages(segment_id) where segment_id is not null;

create index idx_telegram_link_tokens_token on public.telegram_link_tokens(token);
create index idx_telegram_link_tokens_expires_at on public.telegram_link_tokens(expires_at);

create index idx_scheduled_tasks_due_once
  on public.scheduled_tasks(enabled, run_at) where type = 'once';
create index idx_scheduled_tasks_due_recurring
  on public.scheduled_tasks(enabled, cron_expression, last_run_at) where type = 'recurring';

create index idx_agent_runs_user on public.agent_runs(user_id, started_at desc);
create index idx_agent_runs_status on public.agent_runs(user_id, status) where status = 'running';

create index idx_usage_events_user_created on public.usage_events(user_id, created_at desc);
create index idx_usage_events_agent_run on public.usage_events(agent_run_id) where agent_run_id is not null;

create index idx_background_jobs_user_created on public.background_jobs(user_id, created_at desc);
create index idx_background_jobs_queue
  on public.background_jobs(status, created_at asc) where status in ('queued', 'running');
create index idx_background_job_events_job_seq on public.background_job_events(job_id, seq asc);

create index documents_user_id_idx on documents(user_id);
create index documents_user_folder_idx on documents(user_id, folder);
create index document_shares_share_id_idx on document_shares(share_id);
create index document_shares_user_id_idx on document_shares(user_id);
create index idx_segment_artifacts_segment on public.segment_artifacts(segment_id, created_at desc);
create index idx_segment_artifacts_conversation on public.segment_artifacts(conversation_id, created_at desc);
create index idx_segment_artifacts_user on public.segment_artifacts(user_id, created_at desc);
```

## Notes

- Planning/delegation progression is streamed as events; there are no dedicated relational plan/delegation tables.
- Background job progress is event-log style (`background_job_events`), separate from run-level telemetry (`agent_runs`).
- `014_segment_artifacts.sql` requires `012_conversation_segments.sql` to be applied first.
- The TypeScript runtime shape reference is `src/lib/types/database.ts`.
