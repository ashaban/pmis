-- Personal notes: an independent module, private to the user who wrote them.
create table notes (
  id          serial primary key,
  user_id     integer not null references users(id) on delete cascade,
  title       text not null default '',
  body        text not null default '',
  color       text,
  tags        text[] not null default '{}',
  pinned      boolean not null default false,
  archived    boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint notes_not_empty check (title <> '' or body <> '')
);
create index notes_user_idx on notes (user_id, archived, pinned desc, updated_at desc);
