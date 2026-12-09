# Architecture

## Overview

Hada is a Next.js App Router application with an in-process agent runtime.

Design priorities in the current implementation:

1. Single runtime path for all channels (`web`, `telegram`, `scheduled`)
2. Supabase-backed persistence with RLS isolation
3. Real-time UX via SSE for chat and poll/replay for long background runs
4. One visible user thread with internal topic segmentation and bounded context retrieval
5. Registry-based tool extension with explicit per-tool risk policy

## System Topology

```text
Users
  ├─ Web UI (/, /chat, /projects, /docs, /workflows, /activity, /settings)
  ├─ Telegram Bot
  └─ Cron Scheduler

Next.js App
  ├─ App Router pages/components
  ├─ API routes
  │   ├─ /api/chat
  │   ├─ /api/background-jobs/*
  │   ├─ /api/conversations/*
  │   ├─ /api/messages/[id]/feedback
  │   ├─ /api/documents/*
  │   ├─ /api/integrations/*
  │   ├─ /api/dashboard/*
  │   ├─ /api/tools
  │   ├─ /api/openrouter/models
  │   ├─ /api/health
  │   ├─ /api/cron
  │   └─ /api/webhooks/telegram
  └─ Runtime libs
      ├─ processMessage()
      ├─ agentLoop()
      ├─ buildSystemPrompt()
      ├─ segment router + context hinting
      ├─ ranked context retrieval + legacy recency fallback
      ├─ segment summaries + segment artifacts
      ├─ context manager + compaction
      ├─ memory extraction / embeddings
      └─ tool registry + tool implementations

Supabase
  ├─ Auth
  └─ Postgres (users, conversations, messages, conversation_segments, user_memories, segment_artifacts, tasks, docs, runs, background jobs)

External services
  ├─ LLM providers
  ├─ Web search providers
  ├─ Google OAuth + Calendar APIs
  └─ Telegram Bot API
```

## Core Request Flows

### Web Chat (`POST /api/chat`)

- Authenticates user via Supabase session.
- Supports two entry modes:
  - Normal message (`message`)
  - Regeneration (`regenerateAssistantMessageId`)
- Streams events over SSE (`text/event-stream`).

Execution split:

- Direct run: calls `processMessage()` and streams events live.
- Long-form run: if `isLongJobMessage(message)` returns true, enqueues `background_jobs`, emits a `background_job` event, and exits request quickly.

Long-job trigger (current code):

- Message length `>= 180` chars, or
- Includes hints like `research`, `deep dive`, `memo`, `analyze`, `compare`, `latest news`, etc.

### Background Jobs

- Queued by `/api/chat` via `enqueueBackgroundJob()`.
- Kicked by post-response callback to `/api/background-jobs/[id]/run?token=...`.
- Also drained by `/api/cron` (`processQueuedBackgroundJobs`).
- Progress is stored as `background_job_events` and replayed by polling `GET /api/background-jobs/[id]?after=<seq>`.

### Telegram

- Webhook endpoint: `POST /api/webhooks/telegram`.
- Verifies `x-telegram-bot-api-secret-token` against `TELEGRAM_WEBHOOK_SECRET` (constant-time). Refuses all requests (500) if the secret is unset.
- `/start <token>` links chat to a user via `telegram_link_tokens` + `integrations`.
- Regular text messages run through `processMessage(source="telegram")`.

### Scheduled Runs (`/api/cron`)

- Requires `x-cron-secret` to match `CRON_SECRET` (constant-time). Refuses all requests (500) if the secret is unset.
- Selects due `scheduled_tasks` (`once` past `run_at` + cron-like `recurring` matching the current minute) and runs each through `executeWorkflow(..., "cron")` — the same path as manual **Run now** (see [9. Workflows](#9-workflows)).
- Each run executes in its task's Space (`project_id`), so a scheduled briefing carries that Space's instructions, scoped memory, tools, and conversation.
- Delivers the result to Telegram when linked, prefixed with the Space's emoji + name so a Space briefing reads as that assistant.
- Also processes queued background jobs.

## Runtime Layers

### 1. `processMessage()`

`src/lib/chat/process-message.ts` orchestrates end-to-end execution:

- Resolve/create conversation
- Persist user message
- Build tool context + available tools
- Build system prompt (persona, locale, per-turn language override, memory, integrations, preferences)
- Compute a segment context hint for the current turn
- Retrieve ranked conversation context when enabled
- Resolve provider/model selection
- Select run budgets
- Execute `agentLoop()`
- Persist assistant message + metadata
- Persist `agent_runs` telemetry
- Fire-and-forget follow-up suggestion generation
- Fire-and-forget post-turn memory extraction
- Fire-and-forget segment decision persistence
- Fire-and-forget segment summary refreshes
- Fire-and-forget segment artifact persistence
- Fire-and-forget conversation compaction checks

### 2. `agentLoop()`

`src/lib/chat/agent-loop.ts` handles iterative tool-using generation.

Key behaviors:

- Streams model output (`text_delta`) and terminal `done` event
- Enforces hard and idle timeouts
- Emits tool and planning events for UI traces
- Runs `plan_task` calls sequentially
- Runs all other tool calls in parallel (`Promise.allSettled`)
- Applies permission policy before execution
- Performs mid-run compaction when messages exceed ~75% of provider context window
- Performs intra-run context trimming (`MAX_RUN_CONTEXT_TOKENS = 80_000`)
- Sanitizes internal reasoning tags from user-visible output
- Extracts and strips hidden internal segment metadata markers from the final response path

### 3. Tool Registry + Policy

- Registry: `src/lib/chat/tools/tool-registry.ts`
- Registration: `src/lib/chat/tools/index.ts`
- Policy: `src/lib/chat/tool-permissions.ts`

Default policy:

- Risk defaults: `low=allow`, `medium=allow`, `high=confirm`
- Tool overrides: `gmail_draft=confirm`, and `mcp_call` is registered as `high`
- Per-run cap: `delegate_task` max 3 calls/run
- Untrusted-content tripwire: results from `web_fetch`, `web_search`, `gmail_search`/`gmail_read`, `drive_search`/`drive_read`, and `mcp_call` (`UNTRUSTED_OUTPUT_TOOLS`) are wrapped in `<untrusted_content source="…">` before reaching the model, and `prompts/system.md` instructs it to treat that text as data. Once any of them has run in a turn, `schedule_task`, `create_calendar_event`, and `update_calendar_event` escalate from `allow` to `confirm`.
- Per-source policy (`policyForSource`): the confirm flow only exists on the web UI, so on `telegram` and `scheduled` runs every `confirm` becomes `deny` — the model receives a reason string and the run continues instead of stalling.
- `confirm` pauses the run (human-in-the-loop): the loop emits a `permission_request`, ends the turn, and persists the proposed action to `messages.metadata.confirmation`. The UI renders an approval card; on approval `POST /api/chat/confirm-action` executes the tool server-side and appends the outcome. High-risk tools (`delete_*`, `gmail_send`) flow through this path.

Per-space tool allowlist:

- `ToolRegistry.getAvailable(context, connectedIntegrations, allowedTools?)` builds the live tool set. `allowedTools` is a space's `projects.tool_allowlist`: `null` = unrestricted (default), `[]` = core essentials only, `[...]` = those gateable tools plus the always-on core.
- `ALWAYS_ON_TOOL_NAMES` (`save_memory`, `recall_memory`, `plan_task`, `delegate_task`, `render_card`) can never be gated — scoped memory, planning/delegation, and card rendering always work. Everything else is "gateable" and subject to the allowlist. Integration gating still applies on top.
- `processMessage` fetches the allowlist in its first round (`getProjectToolAllowlist`, which degrades to `null` if the column is absent, so chat never breaks) and threads it into `createTools`. `delegate_task` sub-agents draw from the already-filtered pool, so a space's restriction propagates into them. See [8. Spaces](#8-spaces).

Current registered tools:

- Memory: `save_memory`, `recall_memory`
- Web: `web_search`, `web_fetch`
- Scheduling/system: `schedule_task`, `plan_task`, `delegate_task`
- Documents & Wiki: `list_documents`, `read_document`, `create_document`, `update_document`, `search_documents`, `delete_document`
- Structured output: `render_card`
- Integration bridge: `mcp_call` (`high` risk → always confirmed; HTTPS only, public hosts only, no redirects)
- Google Calendar: `list_calendar_events`, `create_calendar_event`, `update_calendar_event`, `delete_calendar_event`
- Gmail: `gmail_search`, `gmail_read`, `gmail_draft`, `gmail_send` (`gmail_send` is `high` risk → routes through the approval flow)
- Google Drive (read-only): `drive_search`, `drive_read`

File attachments (multimodal text ingest): users can upload PDF / Word / Excel / CSV / text files in chat. `POST /api/attachments/extract` parses them to text server-side (`src/lib/attachments/extract.ts`, via `pdf-parse`/`mammoth`/`xlsx`); the extracted text is attached to the next message using the existing attached-context path (no chat API change). Image/vision ingest is not supported (the provider message layer is text-only).

### 4. Prompt Assembly

`buildSystemPrompt()` combines:

- Base prompt (`src/lib/chat/prompts/system.md`)
- Persona + custom instructions
- Onboarding-derived working style/preferences
- Locale/language guidance from saved settings
- Per-turn language override based on the latest user message (`en`, `ko`, `ja`, `zh`)
- Available tool list
- User context (name/email/tier/integrations/timezone/local time)
- Long-term memory summary with class-aware gating
- Channel context (`web` / `telegram` / `scheduled`)
- Internal topic-segment instructions for the model
- LLM Wiki schema (dynamically injected only if the user has an active `wiki/` folder)

For Anthropic, stable/dynamic prompt parts are passed separately to enable prompt-caching behavior.

### 5. Topic Segments and Context Retrieval

Hada still keeps a single visible conversation thread per user, but the runtime no longer treats that thread as one flat prompt transcript.

Current flow:

1. `computeContextHint()` inspects the active segment plus recent closed segments.
2. `agentLoop()` emits a hidden segment signal (`continue`, `new`, `revive`) in the model output.
3. `persistSegmentDecision()` attaches both the user and assistant messages to a `segment_id`, creating or reviving a segment as needed.
4. `retrieveRankedConversationContext()` assembles bounded prompt context from:
   - active-segment recent messages
   - active-segment summary
   - relevant older segment summaries
   - class-aware long-term memories
   - durable segment artifacts
5. If ranked retrieval fails or is disabled, Hada falls back to `assembleConversationContext()` recency-based assembly.

Ranked retrieval is enabled by default and can be disabled with `HADA_ENABLE_RANKED_CONTEXT_RETRIEVAL=0`.

### 6. Memory Pipeline

Long-term memory table: `user_memories`.

Write paths:

1. Explicit `save_memory` tool
2. Pre-compaction extraction (`flushMemoriesBeforeCompaction`)
3. Post-turn extraction (`extractMemoriesFromTurn`)

Read path:

- `recall_memory` first tries semantic search (`match_user_memories` via pgvector), then text fallback.
- Prompt assembly globally injects pinned/profile/preference memories that fit the memory budget.
- Ranked retrieval can additionally pull project/archive memories when they are relevant to the current segment set.

Embeddings are optional:

- If embedding generation fails or keys are missing, text memories still persist.

### 7. Segment Summaries and Artifacts

- Segment summaries are refreshed asynchronously by `queueSegmentSummaryRefresh()` when a segment is closed, revived, or has grown enough since the previous summary.
- `maybeCompactConversation()` is segment-aware: it prefers compacting runs of messages within the same `segment_id` boundary instead of mixing unrelated topics.
- Long-form outputs can be persisted to `segment_artifacts` so future turns can recall the artifact summary instead of replaying the full research transcript.

### 8. Spaces

Spaces turn the single assistant into several specialized ones — each with its own conversation, identity, memory scope, and tool permissions. The DB table is still named `projects` and code/params use `projectId`; everything user-facing says **Spaces**. `project_id IS NULL` is the default **General** space (the pre-existing conversation). RLS is owner-scoped throughout.

- **Own conversation** (`017_project_conversations.sql`): `conversations.project_id` gives each space its own thread. `getOrCreateConversation(userId, projectId)` resolves it; `?project=<id>` on `/chat` sends `projectId` to `POST /api/chat`. This **supersedes** the original 016 model — spaces are now separate conversations, not just segment groups inside one shared thread.
- **Identity** (`019_space_persona.sql`, `020_space_suggestions.sql`): `projects.emoji`, `projects.color` (accent hex), and `projects.suggestions text[]` (empty-state starter cards). `src/lib/space-templates.ts` prefills these at creation.
- **Instructions** (`018_space_instructions_and_scoped_memory.sql`): `projects.instructions` is injected into the system prompt as a "Space instructions" section by `buildProjectContextSection` (process-message.ts).
- **Scoped memory** (`018_...`): `user_memories.project_id` (NULL = global, visible everywhere; set = that space only). `save_memory` takes a `scope` (`space` | `global`); recall filters `project_id IS NULL OR = active` at every read site, including the `match_user_memories` RPC (now 5-arg with `match_project_id`). The old `unique(user_id, topic)` was dropped so a topic can exist per space.
- **Tool allowlist** (`021_space_tool_allowlist.sql`): `projects.tool_allowlist text[]` restricts which gateable tools the space may use — see [3. Tool Registry + Policy](#3-tool-registry--policy) for enforcement.
- **Docs binding**: a space's `folder` still binds it to `documents` with the same folder value; its turns tag `conversation_segment.metadata.project_id`, so a space transitively owns its segments and their `segment_artifacts`.
- **Surfaces**: `/projects` (list/create/delete + per-space identity / instructions / tool pickers + "Open in chat"), a top-bar Space switcher and a persistent desktop Spaces rail in `/chat`, and `GET /api/projects/[id]` returns the space with its documents and segments.

### 9. Workflows

Workflows are recurring/one-time automations — the user-facing proactivity surface. A workflow **is a `scheduled_tasks` row**; there is no separate table. Promoted from a Settings tab to a top-level destination (`/workflows`).

- **Templates** (`src/lib/workflows/templates.ts`): curated starters (morning email digest, day-ahead briefing, meeting prep, weekly review, follow-up nudge, industry scan) with editable instructions, a friendly frequency (`daily` / `weekdays` / `weekly_monday`), and a Space picker. `localScheduleToCron` converts the choice to a UTC cron expression.
- **Human-readable schedules** (`src/lib/workflows/schedule.ts`): timezone-aware helpers turn the stored UTC cron back into a readable schedule and the exact next run in the viewer's timezone, so a workflow can be reviewed before creation. Raw cron stays available under advanced details.
- **Execution** (`src/lib/workflows/execute-workflow.ts`): `executeWorkflow(supabase, task, trigger)` is the single path for both cron and manual **Run now**. It (1) takes an atomic `claim_workflow_execution` claim (migration 023) so overlapping workers can't double-run — a lost claim raises `WorkflowBusyError` (HTTP 409); (2) runs `processMessage` with the task's `projectId` (Space-scoped) and `scheduledTaskId`; (3) delivers to Telegram with the Space label; (4) returns a `resultUrl` deep-linking the produced message. On a gateway error it returns `success: false` with an "Open result" link. A claim RPC error surfaces as "apply migration 023".
- **History**: each run tags `agent_runs.metadata.scheduled_task_id`, powering per-workflow run history; Space cards and Activity filter on `agent_runs.metadata.project_id`.
- **Surfaces**: `/workflows` (active workflows first, then the template gallery; create/edit/pause/resume/delete + Run now), and `POST /api/dashboard/tasks/[id]/run` (Run now — authenticates user-scoped, executes service-role).

### 10. To-dos and "Needs you"

To-dos are things the user means to do with no set time; unlike workflows, nothing runs. They live in `todos` (migration 028, own-row RLS).

- **Tools** (`src/lib/chat/tools/todos.ts`): `add_todo` (title, optional `due_on`; saved in the current Space), `list_todos`, `complete_todo`. `add_todo` is in `escalateAfterUntrusted`, so after outside content is read this turn it asks first, and a to-do can't be planted by an email or page. The `schedule_task` description points the model at `add_todo` when no time is given. All three are always on (`ALWAYS_ON_TOOL_NAMES`), so a Space's tool allowlist doesn't remove them; the approval card shows `add_todo` as "Add this to your to-dos?" with the title and due date.
- **Sidebar** (`src/components/app/needs-you.tsx`): the "Needs you" section lists approvals waiting, workflows whose latest run in the last day failed (`latestFailures`), what's running, and open to-dos with a checkbox, a remove button and an inline "Add a to-do" field. Data comes from `GET /api/needs-you` (database only, no Google calls) and reloads on focus, on `TODOS_CHANGED_EVENT`, and when a chat reply finishes. `POST /api/todos` and `PATCH`/`DELETE /api/todos/[id]` change to-dos.
- **Briefing**: open to-dos (at most 5, due-dated first) appear on the briefing card and in the posted morning briefing, with titles passed through `plain()`; the headline adds "N to-dos are due." for ones due today or overdue in the user's zone.
- **Before migration 028**: every read returns no to-dos and the tools say to-dos aren't set up, so nothing breaks.

## UI Architecture

### Navigation shell

A shared header (`src/components/app/app-header.tsx`) gives Chat, Spaces, Docs, Workflows, and Activity one consistent navigation shell (labeled primary destinations, a **More** menu on narrow screens), keeping the active Space visible across surfaces. Account preferences and integrations stay in `/settings`.

### `/chat`

Primary assistant UI with:

- SSE streaming content
- Trace timeline (tools, thinking, delegation)
- Task plan card rendering
- Tool status pills
- Regenerate + feedback actions
- Follow-up suggestion chips
- Document attach picker
- Artifact side panel for document tool output
- Language-aware responses based on saved locale plus latest-message override

### `/docs`

Document workspace with:

- User-scoped document CRUD
- Folder grouping (`folder` column)
- Tiptap markdown editing with `[[wikilink]]` support
- `.md` and `.txt` upload (global and wiki-specific drop zones)
- LLM-maintained personal wiki in the `wiki/` folder with strict schema rules
- Interactive SVG graph visualization of wiki pages and their connections
- Share link creation and public shared-doc view
- Deep-linking navigation and click-to-traverse wiki links

### `/settings`

Tab surfaces:

- Integrations
- Account/profile + provider/persona/preferences
- Memory management (per-Space filtering, friendly titles)
- Runtime status

Tabs sync with the URL (`?tab=`). Workflows were promoted out of Settings to the top-level [`/workflows`](#9-workflows) destination.

### `/workflows`

Templated scheduled automations — see [9. Workflows](#9-workflows). Active workflows first, then the template gallery; create / edit / pause / resume / delete + **Run now**, with friendly schedules and the next run shown before creation.

### `/activity`

Run history from `agent_runs`: each run links to its conversation/document/result, with Space and status filters, combined tool badges, and readable status labels.

### `/` (home)

Marketing/entry page; auth flows route users to chat/settings/docs surfaces.

## Data and Observability

Persisted telemetry and state:

- `messages` holds conversation content + metadata
- `conversation_segments` tracks internal topic boundaries, summaries, and activity
- `agent_runs` stores per-run status/duration/tool call summaries
- `background_jobs` + `background_job_events` store long-run state and replayable events
- `segment_artifacts` stores durable outputs tied to topic segments

Live-only state (not relationally normalized):

- Per-run plan/delegation timeline state
- Intermediate reasoning/status stream details

## Security Model

See `docs/SECURITY-REVIEW.md` for the full review, rationale, and known limitations.

- Supabase Auth for user identity/session.
- RLS on user-owned tables (`auth.uid() = user_id` semantics). Routes that use the service-role client re-check ownership explicitly before acting.
- Service-role client is used in trusted server contexts (cron/webhook/background processing).
- Telegram webhook and cron endpoint require their shared-secret headers (`TELEGRAM_WEBHOOK_SECRET`, `CRON_SECRET`), compared in constant time via `src/lib/auth/shared-secret.ts`; both return 500 when the secret is unset.
- Outbound requests chosen by the model (`web_fetch`, `mcp_call`) go through `src/lib/net/safe-url.ts`: HTTP(S) only, no embedded credentials, DNS-resolved rejection of loopback/private/link-local/CGNAT/ULA addresses, and per-hop re-validation of redirects (max 5).
- Google OAuth tokens are encrypted at rest with AES-256-GCM (`src/lib/crypto/secrets.ts`, key `INTEGRATION_ENCRYPTION_KEY`). Legacy plaintext rows are re-encrypted on first read; connecting Google is refused when the key is missing.
- Prompt-injection defenses: untrusted tool output is delimited, and side-effecting tools escalate to confirmation after untrusted content is seen (see Tool System above).
- Rate limiting: per-user fixed windows via the `check_rate_limit` RPC (`src/lib/rate-limit.ts`) on chat (40/10 min), confirm-action, attachment extraction (15/10 min), and Telegram link minting (10/10 min). Chat messages are capped at 32 000 characters.
- Share links: UUID-validated, optional `expires_at`, served with `Cache-Control: no-store` and `X-Robots-Tag: noindex`.
- HTTP headers (`next.config.ts`): CSP (`connect-src` limited to self + Supabase, `frame-ancestors 'none'`), HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- Mermaid renders with `securityLevel: "strict"` pinned.

## Current Constraints / Intentional Gaps

- `POST /api/dashboard/tasks/[id]/run` runs a workflow immediately via `processMessage` (source `scheduled`), delivering to Telegram if linked and stamping `last_run_at`.
- Schedule/table cards only render when card payloads are present in `messages.metadata.cards`; `web_search` does not auto-emit those payloads today.
- User-level provider/model overrides are admin-only by design.
- The memory schema supports classes (`profile`, `project`, `preference`, `archive`), but not every write path classifies memories automatically yet.
