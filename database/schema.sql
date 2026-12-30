-- KALASetu database schema for Supabase (Postgres).
-- Run this once in the Supabase SQL Editor.

create table if not exists designs (
    id text primary key,
    motif_name text not null,
    motif_url text not null,
    confidence real not null default 0,
    source text not null check (source in ('live', 'saved')),
    created_at timestamptz not null default now()
);

create table if not exists charts (
    id text primary key,
    design_id text references designs(id) on delete set null,
    payload jsonb not null,
    created_at timestamptz not null default now()
);

create table if not exists orders (
    id text primary key,
    chart_id text not null,
    chart jsonb,
    budget_inr integer not null check (budget_inr > 0),
    deadline_days integer not null check (deadline_days > 0),
    customer jsonb,
    status text not null default 'requested'
        check (status in ('requested', 'quoted', 'accepted')),
    quote jsonb,
    created_at timestamptz not null default now()
);

create index if not exists orders_created_at_idx on orders (created_at desc);
