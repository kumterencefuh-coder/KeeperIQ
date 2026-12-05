-- KeeperIQ Scouting Network schema (Neon Postgres)
create extension if not exists pgcrypto;

create table if not exists goalkeepers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null,
  date_of_birth date,
  country text,
  city text,
  club text,
  height_cm int,
  dominant_hand text,
  preferred_foot text,
  bio text,
  phone text,                      -- never returned to scouts; contact is brokered
  age_group text not null check (age_group in ('U12','U15','U17','U20','Senior')),
  kgr int check (kgr between 0 and 100),
  classification text,
  confidence text,
  categories jsonb not null default '{}',
  assessed_at timestamptz,
  guardian_consent boolean not null default false,
  status text not null default 'pending' check (status in ('pending','approved','rejected','removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists goalkeepers_search on goalkeepers (status, age_group, country, kgr desc);

create table if not exists scouts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  organisation text not null,
  role text not null,
  country text,
  key_hash text unique,            -- sha256 of the issued API key
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists scout_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  organisation text not null,
  role text not null,
  country text,
  message text,
  created_at timestamptz not null default now()
);

create table if not exists contact_requests (
  id uuid primary key default gen_random_uuid(),
  scout_id uuid not null references scouts(id),
  goalkeeper_id uuid not null references goalkeepers(id),
  message text not null,
  status text not null default 'pending' check (status in ('pending','forwarded','declined')),
  created_at timestamptz not null default now()
);
