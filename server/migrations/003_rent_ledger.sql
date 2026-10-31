-- Rent as a running balance instead of "paid until the last period's end".
--
-- Each lease has a rent schedule (rent_changes). Rent falls due monthly from the move-in day,
-- at the rate in force on that day; what a tenant owes is everything due so far, plus any extra
-- charges, minus payments and waivers. Underpayments and old rates stay visible this way.

create table rent_changes (
  id             serial primary key,
  lease_id       int not null references leases on delete cascade,
  effective_from date not null,
  monthly_rent   numeric(16,2) not null check (monthly_rent > 0),
  notes          text,
  created_at     timestamptz not null default now(),
  unique (lease_id, effective_from)
);

-- Seed schedules from payment history: a new rate wherever amount ÷ months changes.
insert into rent_changes (lease_id, effective_from, monthly_rent, notes)
select lease_id, period_start, rate, 'From payment history'
  from (select lease_id, period_start, round(amount / months, 2) as rate,
               lag(round(amount / months, 2)) over (partition by lease_id order by period_start) as prev
          from payments where months > 0) x
 where prev is null or prev <> rate;

-- The first rate applies from move-in.
update rent_changes rc set effective_from = l.start_date
  from leases l
 where l.id = rc.lease_id and l.start_date < rc.effective_from
   and rc.effective_from = (select min(effective_from) from rent_changes r where r.lease_id = rc.lease_id);

insert into rent_changes (lease_id, effective_from, monthly_rent)
select id, start_date, monthly_rent from leases l
 where not exists (select 1 from rent_changes r where r.lease_id = l.id);

-- Anything that moves the balance other than rent and payments.
-- amount > 0 charges the tenant (damage, late fee); amount < 0 forgives (discount, waiver).
create table lease_adjustments (
  id          serial primary key,
  lease_id    int not null references leases on delete cascade,
  adjusted_on date not null,
  amount      numeric(16,2) not null check (amount <> 0),
  reason      text not null,
  created_by  int references users on delete set null,
  created_at  timestamptz not null default now()
);
create index lease_adjustments_lease_idx on lease_adjustments (lease_id);

-- Deposit money actually held. leases.deposit stays as the agreed amount.
create table deposit_transactions (
  id          serial primary key,
  lease_id    int not null references leases on delete cascade,
  happened_on date not null,
  kind        text not null check (kind in ('received', 'refunded', 'deducted')),
  amount      numeric(16,2) not null check (amount > 0),
  notes       text,
  created_by  int references users on delete set null,
  created_at  timestamptz not null default now()
);
create index deposit_transactions_lease_idx on deposit_transactions (lease_id);
