-- KALASetu: Opportunities & Mela Preparation Planner
-- Additive migration. Does not modify existing orders or marketplace tables.
-- Run in the Supabase SQL Editor after schema.sql and 002_marketplace.sql.

create table if not exists public.artisan_opportunity_prep (
  user_id        uuid        not null references auth.users(id) on delete cascade,
  opportunity_id text        not null check (char_length(opportunity_id) between 1 and 80),
  saved          boolean     not null default false,
  prep_status    text        not null default 'not_started'
                             check (prep_status in ('not_started', 'preparing', 'applied')),
  checked_items  text[]      not null default '{}',
  notes          text        not null default '' check (char_length(notes) <= 1000),
  updated_at     timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);

-- Keep updated_at current on every write.
create or replace function public.set_opportunity_prep_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_opportunity_prep_updated_at on public.artisan_opportunity_prep;
create trigger trg_opportunity_prep_updated_at
  before update on public.artisan_opportunity_prep
  for each row execute function public.set_opportunity_prep_updated_at();

-- Strict per-user Row Level Security.
alter table public.artisan_opportunity_prep enable row level security;

drop policy if exists "opportunity_prep_select_own" on public.artisan_opportunity_prep;
create policy "opportunity_prep_select_own"
  on public.artisan_opportunity_prep
  for select
  using (auth.uid() = user_id);

drop policy if exists "opportunity_prep_insert_own" on public.artisan_opportunity_prep;
create policy "opportunity_prep_insert_own"
  on public.artisan_opportunity_prep
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "opportunity_prep_update_own" on public.artisan_opportunity_prep;
create policy "opportunity_prep_update_own"
  on public.artisan_opportunity_prep
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "opportunity_prep_delete_own" on public.artisan_opportunity_prep;
create policy "opportunity_prep_delete_own"
  on public.artisan_opportunity_prep
  for delete
  using (auth.uid() = user_id);

grant select, insert, update, delete on public.artisan_opportunity_prep to authenticated, service_role;
