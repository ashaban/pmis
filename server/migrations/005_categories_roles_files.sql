-- Project categories, so car and household spending stop inflating construction totals.
-- Every project carries its root's category; the API keeps sub-projects in line.
alter table projects add column category text not null default 'construction'
  check (category in ('construction', 'vehicle', 'home', 'other'));

-- admin: everything incl. users · editor: record and edit data · viewer: read only
alter table users add column role text not null default 'admin'
  check (role in ('admin', 'editor', 'viewer'));

-- Files attached to records: receipts, signed contracts, NIDA copies, photos.
-- Bytes live under server/uploads/<stored_name>; this table is the index.
create table attachments (
  id          serial primary key,
  entity      text not null check (entity in ('expense', 'running_cost', 'lease', 'tenant', 'property')),
  entity_id   int not null,
  filename    text not null,
  mime        text not null,
  size_bytes  int not null,
  stored_name text not null unique,
  created_by  int references users on delete set null,
  created_at  timestamptz not null default now()
);
create index attachments_entity_idx on attachments (entity, entity_id);
