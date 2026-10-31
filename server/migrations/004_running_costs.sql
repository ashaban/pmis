-- What a house costs to keep after it is built: repairs, LUKU, water, land rent, agent fees...
-- Construction stays in projects; these feed net income and payback.
create table running_costs (
  id          serial primary key,
  property_id int not null references properties on delete restrict,
  unit_id     int references units on delete set null,   -- null = the whole site
  category    text not null,
  description text,
  amount      numeric(16,2) not null check (amount >= 0),
  spent_on    date not null,
  created_by  int references users on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index running_costs_property_idx on running_costs (property_id);
create index running_costs_spent_on_idx on running_costs (spent_on);
