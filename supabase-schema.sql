-- ============================================================
-- Optional Supabase schema for "El Botiquín de la Suerte"
-- Run this in the Supabase SQL editor if you want to use Supabase
-- instead of Netlify Blobs (the default storage).
-- ============================================================

create table if not exists public.participants (
  id           uuid primary key default gen_random_uuid(),
  full_name    text        not null,
  email        text        not null,
  phone        text        not null,
  country      text        not null,
  selected_kit smallint    not null check (selected_kit between 1 and 4),
  -- Prize is null when stock for all categories is exhausted; the
  -- participant still enters the big-prize raffle via raffle_code.
  prize_id     smallint    null check (prize_id between 1 and 4),
  prize_name   text        null,
  raffle_code  text        not null,
  ip           text,
  user_agent   text,
  created_at   timestamptz not null default now()
);

-- Uniqueness enforcement (anti-repeat).
create unique index if not exists participants_email_key  on public.participants (lower(email));
create unique index if not exists participants_phone_key  on public.participants (phone);
create unique index if not exists participants_raffle_key on public.participants (raffle_code);

-- Service-role key is used from Netlify Functions, so RLS can stay enabled
-- and no anon access is granted. The functions act as the only writer/reader.
alter table public.participants enable row level security;
