-- Projects & Rentals: one schema for construction projects and the houses they produce.
--
-- Money is numeric(16,2) (TZS, but nothing here assumes a currency). Quantities are
-- numeric because the old PMIS stored fractional quantities (e.g. 2.5 lorries of sand).

create table users (
  id            serial primary key,
  full_name     text not null,
  username      text not null unique,
  password_hash text not null,
  -- 'md5' rows come from the old PHP system; they are rehashed to bcrypt on first login.
  password_algo text not null default 'bcrypt' check (password_algo in ('bcrypt', 'md5')),
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------- projects

create table technician_categories (
  id         serial primary key,
  name       text not null unique,
  created_at timestamptz not null default now()
);

create table technicians (
  id         serial primary key,
  full_name  text not null,
  phone      text,
  notes      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table technician_category_members (
  technician_id int not null references technicians on delete cascade,
  category_id   int not null references technician_categories on delete cascade,
  primary key (technician_id, category_id)
);

create table projects (
  id             serial primary key,
  parent_id      int references projects on delete restrict,
  name           text not null,
  description    text,
  start_date     date,
  end_date       date,
  status         text not null default 'active'
                 check (status in ('planned', 'active', 'completed', 'on_hold')),
  budget         numeric(16,2),
  -- Agreed labour fee for the lead technician. Informational only: as in the old PMIS,
  -- project cost is the sum of recorded expenses (labour is recorded as an expense line).
  technician_id  int references technicians on delete set null,
  technician_fee numeric(16,2),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (parent_id is distinct from id)
);
create index projects_parent_idx on projects (parent_id);

create table expenses (
  id          serial primary key,
  project_id  int not null references projects on delete restrict,
  item_name   text not null,
  description text,
  quantity    numeric(14,3) not null default 1,
  unit_price  numeric(16,2) not null,
  amount      numeric(16,2) generated always as (round(quantity * unit_price, 2)) stored,
  spent_on    date not null,
  created_by  int references users on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index expenses_project_idx on expenses (project_id);
create index expenses_spent_on_idx on expenses (spent_on);

-- ---------------------------------------------------------------- rentals

create table properties (
  id          serial primary key,
  name        text not null,
  kind        text,                -- e.g. 'Apartment block', 'House', 'Frame'
  location    text,
  description text,
  color       text,                -- accent used for the property across the UI
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- The projects whose cost this property must pay back. Each linked project counts with
-- its whole sub-tree; overlapping links (a project and its own child) are de-duplicated.
create table property_projects (
  property_id int not null references properties on delete cascade,
  project_id  int not null references projects on delete cascade,
  primary key (property_id, project_id)
);

create table units (
  id           serial primary key,
  property_id  int not null references properties on delete cascade,
  name         text not null,
  bedrooms     int,
  default_rent numeric(16,2),
  notes        text,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (property_id, name)
);

create table tenants (
  id                serial primary key,
  full_name         text not null,
  phone             text,
  email             text,
  id_number         text,
  emergency_contact text,
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- A lease is one tenant's continuous occupancy of one unit. It stays open (end_date null)
-- until the tenant moves out; each payment covers an explicit period inside it.
create table leases (
  id           serial primary key,
  unit_id      int not null references units on delete restrict,
  tenant_id    int not null references tenants on delete restrict,
  start_date   date not null,
  end_date     date,
  monthly_rent numeric(16,2) not null,
  deposit      numeric(16,2) not null default 0,
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);
create unique index leases_one_active_per_unit on leases (unit_id) where end_date is null;
create index leases_tenant_idx on leases (tenant_id);

create table payments (
  id           serial primary key,
  lease_id     int not null references leases on delete restrict,
  paid_on      date not null,
  amount       numeric(16,2) not null check (amount >= 0),
  months       numeric(5,2),
  -- Rent period this payment covers: [period_start, period_end). The next period starts
  -- on period_end, which is therefore also the date the next payment falls due.
  period_start date not null,
  period_end   date not null,
  method       text,               -- Cash, Bank, M-Pesa, Tigo Pesa, Airtel Money, ...
  reference    text,
  notes        text,
  created_by   int references users on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (period_end > period_start)
);
create index payments_lease_idx on payments (lease_id);
create index payments_paid_on_idx on payments (paid_on);
