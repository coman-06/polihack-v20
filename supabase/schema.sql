-- Workshop desk schema. Paste into Supabase → SQL Editor → Run.
-- Safe to re-run: it drops and recreates the demo tables.
--
-- Row Level Security is ON for every table with no policies, so the public
-- anon key can read nothing. Only our server, with the service role key,
-- reaches the data.

drop table if exists activity_log, messages_outbox, proposal_changes, proposals,
  lift_outages, jobs, parts, vehicles, customers, mechanics, lifts cascade;

create table lifts (
  id   text primary key,              -- L1
  name text not null,                 -- Lift 1
  kind text not null check (kind in ('two-post', 'four-post', 'alignment'))
);

create table mechanics (
  id          text primary key,       -- M1
  name        text not null,          -- staff, fictional
  skills      text[] not null,
  shift_start time not null,
  shift_end   time not null
);

-- PERSONAL DATA. No agent tool ever selects from this table.
create table customers (
  id    text primary key,             -- C-1001
  name  text not null,
  phone text not null,
  email text not null,
  -- Terms, and consent for WhatsApp updates (migrations/002-whatsapp.sql)
  terms_accepted_at        timestamptz,
  terms_version            text,
  whatsapp_state           text not null default 'off'
    check (whatsapp_state in ('off', 'pending', 'confirmed', 'opted_out')),
  whatsapp_consent_at      timestamptz,
  whatsapp_consent_version text,
  whatsapp_confirmed_at    timestamptz,
  whatsapp_opted_out_at    timestamptz
);

-- The plate is personal data; agent tools read only make, model and year.
create table vehicles (
  id          text primary key,       -- V-1
  customer_id text not null references customers(id),
  make        text not null,
  model       text not null,
  year        int  not null,
  plate       text not null
);

create table parts (
  id        text primary key,         -- P-1
  name      text not null,
  fits      text[] not null default '{}',
  stock     int not null default 0,
  price_ron numeric(10,2) not null
);

create table jobs (
  id                text primary key, -- J-101
  vehicle_id        text not null references vehicles(id),
  work              text not null,
  skill             text not null,
  needs_lift_kind   text not null default 'any',
  duration_min      int  not null,
  day               date not null,
  start_time        time,
  lift_id           text references lifts(id),
  mechanic_id       text references mechanics(id),
  part_ids          text[] not null default '{}',
  estimate_ron      numeric(10,2) not null,
  estimate_accepted boolean not null default false,
  status            text not null default 'scheduled'
    check (status in ('draft', 'scheduled', 'in_progress', 'waiting_parts', 'done', 'cancelled'))
);

create table lift_outages (
  id         bigint generated always as identity primary key,
  lift_id    text not null references lifts(id),
  from_day   date not null,
  until_day  date not null,
  reason     text not null
);

create table proposals (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('replan', 'work_order', 'part_order')),
  summary     text not null,
  payload     jsonb not null default '{}',   -- e.g. a lift outage the plan assumes
  status      text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'applied')),
  created_by  text not null default 'agent',
  created_at  timestamptz not null default now(),
  decided_by  text,
  decided_at  timestamptz
);

create table proposal_changes (
  id            uuid primary key default gen_random_uuid(),
  proposal_id   uuid not null references proposals(id) on delete cascade,
  job_id        text references jobs(id),
  new_day       date,
  new_start     time,
  new_lift_id   text references lifts(id),
  new_mechanic_id text references mechanics(id),
  message_draft text,                         -- uses {{customer_name}}, never a real name
  approved      boolean,                      -- null until the advisor decides
  note          text
);

create table messages_outbox (
  id          uuid primary key default gen_random_uuid(),
  job_id      text references jobs(id),
  customer_id text references customers(id),
  body        text not null,                  -- rendered server-side at send time
  status      text not null default 'queued', -- queued | sending | sent
  created_at  timestamptz not null default now(),
  whatsapp_state      text,                    -- sent | failed | skipped
  whatsapp_message_id text,
  whatsapp_sent_at    timestamptz
);

create table activity_log (
  id       bigint generated always as identity primary key,
  at       timestamptz not null default now(),
  actor    text not null check (actor in ('agent', 'lead', 'mechanic', 'customer', 'system')),
  action   text not null,
  target   text,                               -- references only, never personal data
  allowed  boolean not null,
  detail   text
);

alter table lifts            enable row level security;
alter table mechanics        enable row level security;
alter table customers        enable row level security;
alter table vehicles         enable row level security;
alter table parts            enable row level security;
alter table jobs             enable row level security;
alter table lift_outages     enable row level security;
alter table proposals        enable row level security;
alter table proposal_changes enable row level security;
alter table messages_outbox  enable row level security;
alter table activity_log     enable row level security;
