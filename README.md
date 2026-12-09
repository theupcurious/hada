<div align="center">

# Hada 하다

**An AI assistant that does the work and hands back a finished document.**

[![CI](https://github.com/theupcurious/hada/actions/workflows/ci.yml/badge.svg)](https://github.com/theupcurious/hada/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![License: MIT](https://img.shields.io/badge/license-MIT-green)

[Live site](https://heyhada.com) · [Architecture](docs/ARCHITECTURE.md) · [Setup](docs/SETUP.md) · [Security review](docs/SECURITY-REVIEW.md)

</div>

![Hada landing page](docs/images/landing.png)

Hada (하다, Korean for "to do") takes a task such as research, a plan, a comparison or a weekly brief. It searches the web, reads the pages, shows each step as it works, and writes the result into your Docs with its sources listed. You can use it from the web, from Telegram, or on a schedule.

It is a full-stack Next.js app with its own agent runtime. It does not use an agent framework such as LangChain, or any external agent runtime.

## Features

- **Task-first chat** that streams over SSE, with a live log of what the assistant is searching and reading, and the sources behind each answer
- **Morning briefing**: a one-line summary of the day with suggested next steps, built from your calendar, unread mail, approvals and workflow results. It's on the chat home and posted to your main thread each morning
- **Approvals and permissions**: anything that acts for you can wait for your OK, whether it came from chat, Telegram or a workflow. Pending actions are listed on one page, and per-tool rules ("ask first", "allow", "off") live in Settings
- **Needs you**: a sidebar list of approvals waiting, failed workflows, running tasks and your to-dos. Hada can add and tick off to-dos for you, and you can add them by hand
- **Docs workspace**: a rich-text editor with folders, uploads and share links. Long answers are saved as documents
- **Spaces**: assistants for specific topics, each with its own conversation, persona, instructions, scoped memory and tool allowlist
- **Workflows**: scheduled automations that run as a Space's assistant and deliver to Telegram, with run history and a **Run now** button
- **Long-term memory**: semantic recall over embeddings, with a text-search fallback. "What Hada knows" in Settings shows your working style, wiki pages and memories in one place, with edit and delete
- **Google integration**: Calendar, Gmail (sending needs human approval) and read-only Drive
- **Telegram bot**: link an account with a deep link, then chat with live message edits
- **Plans and billing**: usage metering, per-plan quotas and Stripe subscriptions
- **Four languages** (English, Korean, Japanese, Chinese), with the reply language following the user's latest message
- **A character to work with**: Hada appears as a haetae, a tiger or a moon rabbit, all from Korean folk art, chosen in Settings

## Architecture

```mermaid
flowchart LR
    Web["Web chat<br/>(SSE)"] --> PM
    TG["Telegram<br/>webhook"] --> PM
    Cron["Cron /<br/>Run now"] --> PM

    PM["processMessage()<br/>quota · context · prompt"] --> AL["agentLoop()<br/>async generator"]
    AL <--> LLM["Provider registry<br/>OpenRouter · Anthropic · OpenAI<br/>Gemini · DeepSeek · Groq · …"]
    AL <--> Tools["Tool registry<br/>search · fetch · docs · memory · to-dos<br/>calendar · gmail · drive · schedule"]
    Tools --> Policy{"Permission policy<br/>allow · confirm · deny"}

    PM <--> DB[("Supabase Postgres<br/>RLS on every table")]
    Tools <--> DB
```

Every channel goes through one pipeline. `processMessage()` checks quota, retrieves ranked context (recent turns, topic-segment summaries, long-term memories, saved artifacts) and builds a layered system prompt. It then drives `agentLoop()`, an async generator that streams tokens, runs tool calls against a policy, and filters leaked reasoning and tool-protocol text before anything reaches the user.

There is more detail in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Engineering highlights

- **Self-contained agent runtime.** The agent loop ([`agent-loop.ts`](src/lib/chat/agent-loop.ts)) handles tool execution, planning, delegation to sub-agents and output sanitisation. It works with nine LLM providers through one registry ([`providers.ts`](src/lib/chat/providers.ts)).
- **Long conversations stay coherent.** Threads are split into topic segments, each with a summary and its own durable artifacts. Context is retrieved by rank, not by plain recency.
- **Safe by default with untrusted content.** Any URL the model picks goes through an SSRF guard ([`safe-url.ts`](src/lib/net/safe-url.ts)) that resolves DNS and re-checks every redirect. Output from external tools is wrapped as untrusted, and side-effecting tools such as sending email need explicit approval. Once a run has read an email or web page, even tools the user set to "allow" go back to asking first, so planted instructions can't act on their own.
- **Outside text stays out of the model.** The morning briefing quotes mail subjects and calendar titles, so it's built from a template, posted without a model call, and kept out of model context. Every quoted string is escaped so it can't become a link.
- **Secrets fail closed.** The cron, Telegram and Stripe endpoints refuse requests when their secret is missing. OAuth tokens are encrypted at rest ([`secrets.ts`](src/lib/crypto/secrets.ts)), rate limits run as an atomic Postgres function, and plan quotas are checked before every run.
- **One way to run a workflow.** Scheduled runs and manual **Run now** share a single execution path, guarded by an atomic database claim, so a workflow can't run twice at once.
- **Documented threat model.** [docs/SECURITY-REVIEW.md](docs/SECURITY-REVIEW.md) lists each finding from a whole-app review and how it was fixed.
- **Tested.** Vitest covers the agent loop, tools, context retrieval, permissions, billing and API routes. CI runs lint, a typecheck, the tests and a production build on every pull request and every push to `main`.

## Tech stack

| Layer | Choice |
| --- | --- |
| App | Next.js 16 (App Router), React 19, TypeScript (strict) |
| UI | Tailwind CSS v4, shadcn/ui, Tiptap, Framer Motion |
| Data and auth | Supabase (Postgres, Auth, row-level security, pgvector) |
| AI | In-house agent loop with a multi-provider LLM registry |
| Integrations | Google OAuth (Calendar, Gmail, Drive), Telegram Bot API, Stripe |
| Hosting | Railway |

## Getting started

```bash
git clone https://github.com/theupcurious/hada.git
cd hada
npm install
cp .env.local.example .env.local   # add Supabase and LLM keys
npm run dev
```

You need Node 20.9 or later, a Supabase project and at least one LLM API key. For a new database, run [`supabase/schema.sql`](supabase/schema.sql) once in the Supabase SQL editor. [docs/SETUP.md](docs/SETUP.md) covers every environment variable, the migration chain and the optional integrations.

## Project layout

```
src/
  app/                 routes: chat, docs, projects (Spaces), workflows, activity, settings
    api/               REST + SSE endpoints (see docs/API.md)
  lib/
    chat/              agent loop, providers, prompt assembly, context, tools/
    workflows/         workflow templates and the shared executor
    usage/, billing/   metering, plan quotas, Stripe
    net/, crypto/      SSRF guard, secret encryption
    supabase/, db/     clients and persistence
  components/          app shell and UI components
supabase/
  migrations/          incremental SQL migrations
  schema.sql           full schema for new databases
docs/                  architecture, database, API, setup, security, prompting
```

## Scripts

```bash
npm run dev        # start the dev server
npm run lint       # ESLint
npm run test       # Vitest
npm run build      # production build
npm run db:schema  # regenerate supabase/schema.sql from migrations
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md): runtime layers, request flows, Spaces, Workflows, UI
- [Database](docs/DATABASE.md): tables, RPCs, RLS and the migration chain
- [API reference](docs/API.md): every route
- [Setup](docs/SETUP.md): environment, Supabase and integrations
- [Security review](docs/SECURITY-REVIEW.md): threat model and fixes
- [Prompt guide](docs/PROMPT_GUIDE.md): writing prompts for Hada's runtime

## License

[MIT](LICENSE)
