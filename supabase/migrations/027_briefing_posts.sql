-- One row per user per local day once the morning briefing has been handled
-- (posted, or skipped because there was nothing to report). Claimed before
-- posting, so a deleted briefing isn't posted again and overlapping cron runs
-- can't post twice. Written only by the service role.

create table if not exists public.briefing_posts (
  user_id uuid not null references public.users(id) on delete cascade,
  day date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.briefing_posts enable row level security;
