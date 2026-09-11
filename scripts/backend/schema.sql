create table if not exists leads (
  id bigserial primary key,
  install_id text not null unique,
  email text,
  plan_type text not null default 'free',
  consent_marketing boolean not null default false,
  consent_at timestamptz,
  source text,
  unsubscribed_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists license_events (
  id bigserial primary key,
  event_id text,
  install_id text not null,
  event_type text not null,
  plan_type text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table license_events add column if not exists event_id text;

create index if not exists idx_license_events_install_id on license_events (install_id);
create index if not exists idx_license_events_type on license_events (event_type);
create index if not exists idx_license_events_created_at on license_events (created_at);
create index if not exists idx_license_events_type_created_at on license_events (event_type, created_at);
-- Keep this index non-partial so INSERT ... ON CONFLICT (event_id) can use it.
drop index if exists idx_license_events_event_id;
create unique index if not exists idx_license_events_event_id
  on license_events (event_id);
create unique index if not exists idx_license_events_webhook_id
  on license_events ((metadata->>'webhook_id'))
  where metadata ? 'webhook_id';
