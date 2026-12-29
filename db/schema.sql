create table if not exists runs (
  hour timestamptz primary key,            -- one run an hour, so a repeated call never pays twice
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  error text,
  list_commit text,
  searches jsonb not null default '[]'
);
create table if not exists leads (
  id bigint generated always as identity primary key,
  key text not null,                       -- the project account or the address the posts name
  report text not null,                    -- sent to Harnyx; stored because a retry must send the same text
  opened_at timestamptz not null default now(),
  task_id text,
  started_at timestamptz,
  collected_at timestamptz,
  result text                              -- JSON as text: jsonb refuses \u0000, which web pages can contain
);
create table if not exists posts (
  id text primary key,
  author text not null,
  text text not null,
  likes int not null,
  posted_at timestamptz not null,
  first_seen_at timestamptz not null default now(),
  query text not null,
  lead_id bigint references leads
);
