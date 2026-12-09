-- To-dos: things the user means to do, saved by the assistant (add_todo) or
-- from the sidebar. Open ones are listed under "Needs you" and in the morning
-- briefing. Different from scheduled_tasks, which run at a set time.

create table if not exists public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  -- The Space it was added in; NULL = General. Kept if the Space is deleted.
  project_id uuid references public.projects(id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  due_on date,
  source text not null default 'web',
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_todos_user_open on public.todos (user_id, completed_at, created_at desc);

alter table public.todos enable row level security;

create policy "Users can read own todos"
  on public.todos for select
  using (auth.uid() = user_id);

create policy "Users can create own todos"
  on public.todos for insert
  with check (auth.uid() = user_id);

create policy "Users can update own todos"
  on public.todos for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can delete own todos"
  on public.todos for delete
  using (auth.uid() = user_id);
