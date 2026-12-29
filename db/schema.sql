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
-- Telegram alerts. A row is deleted when the person removes the wallet, sends /delete or blocks the bot.
create table if not exists alert_runs (
  hour timestamptz primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  error text
);
create table if not exists subscriptions (
  chat_id bigint not null,
  wallet text not null,
  created_at timestamptz not null default now(),
  checked_at timestamptz,
  primary key (chat_id, wallet)
);
-- What we told a chat about one wallet and one hacked contract. Not keyed by hack: a hack we list first gets another name on the public list.
create table if not exists alerts (
  chat_id bigint not null,
  wallet text not null,
  chain_id int not null,
  contract text not null,
  last_sent_at timestamptz not null default now(),
  reminders int not null default 0,
  cleared_at timestamptz,
  primary key (chat_id, wallet, chain_id, contract),
  foreign key (chat_id, wallet) references subscriptions on delete cascade
);
-- What the app found about a lead, and what the owner decided. Only approved hacks are on the site.
create table if not exists proposals (
  lead_id bigint primary key references leads,
  evidence jsonb,
  hack jsonb,                              -- the entry for the site, null when nothing was proven
  created_at timestamptz not null default now(),
  decision text,                           -- approved, rejected, removed, or skipped when there was nothing to decide
  decided_at timestamptz
);
-- How many approvals each source answered. Counts only: no wallet and no address.
create table if not exists chain_reads (
  day date not null,
  chain_id int not null,
  checks int not null default 0,
  reads bigint not null default 0,         -- all that were answered
  backup bigint not null default 0,        -- of these, by PublicNode instead of Subnet 19
  primary key (day, chain_id)
);
