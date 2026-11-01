import assert from 'node:assert/strict'
import { test } from 'node:test'
import { splitCosts, withRecovery } from '../src/lib/finance.js'
import { rollup } from '../src/lib/tree.js'
import { vacancies } from '../src/lib/vacancy.js'

test('shared work splits by bedrooms; unit work stays with its units (P17119)', () => {
  const units = [{ id: 3, bedrooms: 1 }, { id: 4, bedrooms: 3 }, { id: 5, bedrooms: 3 }]
  const out = splitCosts(units, [
    { amount: 400, unitIds: [3, 4] },   // "3BRB and 1BRC"
    { amount: 300, unitIds: [5] },      // "3BRA"
    { amount: 700, unitIds: [] },       // fence, paving: common
  ])
  assert.deepEqual(out.get(3), { own: 100, shared: 100 })
  assert.deepEqual(out.get(4), { own: 300, shared: 300 })
  assert.deepEqual(out.get(5), { own: 300, shared: 300 })
})

test('unknown bedrooms count as one', () => {
  const out = splitCosts([{ id: 1, bedrooms: null }, { id: 2, bedrooms: 0 }], [{ amount: 10, unitIds: [] }])
  assert.equal(out.get(1).shared, 5)
})

test('payback uses rent net of running costs', () => {
  const f = withRecovery({ cost: 1200, collected: 500, running: 100, running_12m: 120, rent_roll: 110 })
  assert.equal(f.net, 400)
  assert.equal(f.balance, -800)
  assert.equal(f.payback_months, 8)          // 800 left at (110 − 10) a month
  assert.equal(Math.round(f.recovered_pct), 33)
  assert.equal(withRecovery({ cost: 100, collected: 150, rent_roll: 10 }).payback_months, 0)
})

test('rollup adds sub-project spending up the tree', () => {
  const rows = rollup([
    { id: 1, parent_id: null, direct_total: 10, direct_count: 1, first_spent: '2026-05-02', last_spent: '2026-05-02' },
    { id: 2, parent_id: 1, direct_total: 5, direct_count: 2, first_spent: '2019-07-31', last_spent: '2019-11-15' },
    { id: 3, parent_id: 2, direct_total: 1, direct_count: 1, first_spent: '2023-09-21', last_spent: '2023-09-25' },
  ])
  const byId = Object.fromEntries(rows.map((r) => [r.id, r]))
  assert.equal(byId[1].total, 16)
  assert.equal(byId[2].total, 6)
  assert.equal(byId[1].count, 4)
  assert.equal(byId[1].children, 1)
  // Car Purchase: LC250 directly on it, older cars in sub-projects.
  assert.equal(byId[1].first_spent, '2019-07-31')
  assert.equal(byId[1].last_spent, '2026-05-02')
  assert.equal(byId[2].last_spent, '2023-09-25')
})

test('vacancy: gap between tenants and empty-since for a vacant unit', () => {
  const [v] = vacancies([{ id: 1 }], [
    { unit_id: 1, start_date: '2024-12-13', end_date: '2026-09-13', monthly_rent: 500 },
    { unit_id: 1, start_date: '2026-10-14', end_date: null, monthly_rent: 450 },
  ], '2026-10-29')
  assert.equal(v.vacant_days, 31)
  assert.equal(v.spells[0].ongoing, false)
  assert.equal(v.vacant_since, null)
  const [empty] = vacancies([{ id: 2, default_rent: 300 }], [{ unit_id: 2, start_date: '2025-01-01', end_date: '2026-10-01', monthly_rent: 300 }], '2026-10-29')
  assert.equal(empty.vacant_since, '2026-10-01')
  assert.equal(empty.vacant_days, 28)
})

test('vacancy: a new tenant moving in before the old one leaves is no gap (Kibabage → Lewis)', () => {
  const [v] = vacancies([{ id: 2 }], [
    { unit_id: 2, start_date: '2025-05-21', end_date: '2026-04-21', monthly_rent: 800 },
    { unit_id: 2, start_date: '2026-04-20', end_date: null, monthly_rent: 800 },
  ], '2026-10-29')
  assert.equal(v.vacant_days, 0)
  assert.equal(v.vacant_since, null)
})
