-- BUNYIP daily trek leaderboard
-- Run this once in the Supabase SQL editor (Project -> SQL -> New query).
-- Then paste the project URL and anon public key into config.js.

create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  day text not null,
  name text not null,
  score integer not null,
  created_at timestamptz not null default now()
);

create index if not exists scores_day_score_idx
  on public.scores (day, score desc, created_at asc);

alter table public.scores
  drop constraint if exists scores_score_range;
alter table public.scores
  add constraint scores_score_range check (score >= 0 and score <= 700);

alter table public.scores
  drop constraint if exists scores_name_len;
alter table public.scores
  add constraint scores_name_len check (char_length(trim(name)) between 2 and 16);

alter table public.scores
  drop constraint if exists scores_day_fmt;
alter table public.scores
  add constraint scores_day_fmt check (day ~ '^\d{4}-\d{2}-\d{2}$');

alter table public.scores enable row level security;

drop policy if exists "Anyone can read scores" on public.scores;
create policy "Anyone can read scores"
  on public.scores
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Anyone can submit a valid score" on public.scores;
create policy "Anyone can submit a valid score"
  on public.scores
  for insert
  to anon, authenticated
  with check (
    score >= 0
    and score <= 700
    and char_length(trim(name)) between 2 and 16
    and day ~ '^\d{4}-\d{2}-\d{2}$'
    and name !~ E'[\\n\\r]'
  );

-- No update or delete for the public anon key.
