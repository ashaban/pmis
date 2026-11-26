# PMIS · Projects & Rentals

One system for building houses and renting them out. It replaces the old PHP/MySQL PMIS
(`/var/www/html/pmis`) and the `Wapangaji.xlsx` rent sheet.

- **Projects**: the old project / sub-project tree, expenses (quantity × unit price),
  mafundi and their skills, and the expenditure report, filterable by project, dates and
  text, with CSV export and print.
- **Rentals**: houses → units → tenancies → payments. Each payment covers a period, so the
  system always knows who is paid up, who is due within 30 days and who is overdue (and by how much).
  Printable bilingual receipts and a pre-filled WhatsApp reminder.
- **The link**: a house is linked to the construction projects that built it. Its cost is
  the spending in those projects *and all their sub-projects*. Against that sits the rent
  collected, giving the balance still to recover, the % recovered and an estimated payback time.

Stack: Node 22 + Express 5 + PostgreSQL (`server/`), Vue 3 + Vuetify 4 + Vite (`web/`). Plain JavaScript.

## Setup

```bash
# 1. Database (as a Postgres superuser)
sudo -u postgres psql -c "create role pmis login password 'CHOOSE_A_PASSWORD'"
sudo -u postgres createdb -O pmis pmis

# 2. Config
cp server/.env.example server/.env    # set DATABASE_URL and JWT_SECRET
npm install

# 3. Schema + data
npm run migrate
npm run import:pmis -w server                     # old MySQL PMIS: projects, expenses, mafundi, users
npm run import:xlsx -w server -- "/media/ally/0181446B1515F2FF/ME/Random/Wapangaji.xlsx" --property "Apartments"
npm run layout -w server -- layouts/houses.json   # split "Apartments" into the real sites + link projects
```

Users from the old PMIS keep their username and password. Old md5 hashes are upgraded to
bcrypt on first login. To add or reset an account from the shell:
`npm run user:create -w server -- <username> "Full Name"`.

Both importers refuse to overwrite existing data unless given `--replace`.
`import:pmis --replace` also drops the house ↔ project links.

### Importing the rent sheet

Each sheet is one unit, and each row is one paid period. Consecutive rows for the same tenant become
one tenancy. The last tenant on a sheet stays current, and earlier ones are ended at the end of
their last paid period. The sheet has no payment dates, so imported payments are dated on
the first day of the period they cover. The importer prints a note whenever "Months Paid"
doesn't match the start/end dates.

### Sites, houses and the projects that built them

A **property** is a site: a standalone house on its own compound, a compound shared by several
houses, or a **gorofa** whose apartments sit on numbered floors. Each **unit** records its rooms:
bedrooms, how many are master (own toilet), and whether it has a sitting room, a dining room
(or the two combined) and a kitchen.

Projects can be linked at two levels:
- on the **property**, for work for the whole site (P17119's fence, paving, plot-level work), and
- on a **unit**, for work for that house only (3BRA → Apartment 5).

A unit's cost is its own linked work plus a share of the site's common work. Both are split in
proportion to bedrooms when several units share them. For example, "3BRB and 1BRC" is split 3:1.

`layouts/houses.json` records the current mapping:

| Site | Layout | Unit | Projects |
|---|---|---|---|
| Kinyerezi | own compound | Apartment 1 | House Construction Kinyerezi |
| P18086 | own compound | Apartment 2 | P18086 |
| P17119 | shared compound | Apartment 3 (1BRC), 4 (3BRB), 5 (3BRA) | P17119; units → "3BRB and 1BRC" / "3BRA" |

## Running

```bash
# development: API on :4100, Vite on :5180 (proxies /api)
npm run dev:server
npm run dev:web

# production: build once, then one Node process serves the API and the app on :4100
npm run build
npm start
```

### Behind Apache (same pattern as the other ITSF services)

```apache
ProxyPreserveHost On
ProxyPass        / http://127.0.0.1:4100/
ProxyPassReverse / http://127.0.0.1:4100/
```

Set `COOKIE_SECURE=true` in `server/.env` once it is served over HTTPS.

systemd unit (`/etc/systemd/system/pmis.service`):

```ini
[Unit]
Description=PMIS Projects & Rentals
After=network.target postgresql.service

[Service]
WorkingDirectory=/home/ally/pmis-next/server
ExecStart=/usr/local/bin/node --env-file=.env src/index.js
Restart=on-failure
User=ally

[Install]
WantedBy=multi-user.target
```

## Backups and running as a service

```bash
ops/backup.sh            # pg_dump + uploads to ~/pmis-backups (30 days kept; MIRROR_DIR copies to another disk)
ops/install-service.sh   # systemd user service on :4100 (restarts, survives reboot) + 02:00 nightly backup cron
npm test                 # unit tests for the rent ledger, cost split, vacancy and payback maths
```

Restore: `pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" ~/pmis-backups/pmis-YYYYmmdd-HHMM.dump`.
Uploaded files live in `server/uploads/` (set `UPLOAD_DIR` to move them).

Roles: **admin** (everything, incl. users), **editor** (record and edit), **viewer** (read only).

## How the numbers are worked out

- **Rent is a running balance.** Each tenancy has a rent schedule (rates and the dates they
  start). Rent for each month falls due on that month's first day (counted from move-in) at the
  rate then in force. **Balance** = rent due so far + extra charges − payments − waivers.
- **Paid until** = how far the money reaches when applied to the months in order, so an
  underpayment shows as an earlier date plus a part-paid amount. **Due soon**: within 30 days.
  **Overdue**: anything owed. Tenants who have moved out can still owe.
- Deposits are tracked separately (received / refunded / kept) and never count as rent.
- **House cost** = sum of expenses in the linked projects' sub-trees, each project counted once.
- **Net rent** = rent collected − running costs (repairs, LUKU, land rent…).
- **Payback** = (cost − net rent) ÷ (current monthly rent roll − average monthly running cost over the last 12 months).
- **Vacancy**: gaps between one tenant leaving and the next moving in; rent lost is estimated at the next tenant's rate.
- A project's agreed *fundi fee* is informational. As in the old PMIS, cost is what has been
  recorded as expenses (record labour as an expense line).
# pmis
