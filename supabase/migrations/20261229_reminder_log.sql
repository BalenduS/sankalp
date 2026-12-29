-- What happened to each sankalp reminder and nudge. Written only by the `sankalp` function.
-- 'sent' means a phone's push service accepted it; whether the phone showed it cannot be known from here.
create table if not exists public.sk_reminder_log (
  id uuid primary key default gen_random_uuid(),
  sadhana_id uuid not null references public.sk_sadhanas(id) on delete cascade,
  member_id uuid not null references public.sk_members(id) on delete cascade,
  kind text not null check (kind in ('reminder', 'nudge')),
  local_date date not null,            -- the person's own day
  due_time time not null,              -- a changed time is a new reminder; saving other edits is not
  status text not null default 'sending' check (status in ('sending', 'sent', 'no_phone', 'refused')),
  phones int not null default 0,       -- phones registered at the last try
  reached int not null default 0,      -- of those, how many accepted it
  attempts int not null default 1,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (sadhana_id, kind, local_date, due_time)   -- claiming this row is what stops a second copy
);
create index if not exists sk_reminder_log_member on public.sk_reminder_log(member_id, updated_at desc);

alter table public.sk_reminder_log enable row level security;
revoke all on public.sk_reminder_log from anon, authenticated;
grant select on public.sk_reminder_log to authenticated;
drop policy if exists rem_read_own on public.sk_reminder_log;
create policy rem_read_own on public.sk_reminder_log for select to authenticated
  using (member_id in (select public.sk_my_members()));
