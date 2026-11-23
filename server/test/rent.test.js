import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chargedBetween, ledger, nextPayment, rentAt, statement } from '../src/lib/rent.js'

const lease = (over) => ({ start_date: '2026-01-01', end_date: null, total_paid: 0, total_adjustments: 0,
  schedule: [{ effective_from: '2026-01-01', monthly_rent: 100 }], ...over })

test('rentAt picks the rate in force on the day', () => {
  const schedule = [{ effective_from: '2021-01-01', monthly_rent: 300 }, { effective_from: '2025-01-01', monthly_rent: 350 }]
  assert.equal(rentAt(schedule, '2024-12-31'), 300)
  assert.equal(rentAt(schedule, '2025-01-01'), 350)
})

test('paid exactly to date: settled, paid until the next month', () => {
  const l = ledger(lease({ total_paid: 300 }), '2026-03-10')     // Jan, Feb, Mar due
  assert.equal(l.balance, 0)
  assert.equal(l.paid_until, '2026-04-01')
  assert.equal(l.status, 'due')
})

test('rent falls due on the first day of each month', () => {
  const l = ledger(lease({ total_paid: 300 }), '2026-04-01')
  assert.equal(l.status, 'overdue')
  assert.equal(l.arrears, 100)
  assert.equal(l.months_owed, 1)
})

test('an underpayment shows as an earlier paid-until date and a balance', () => {
  const l = ledger(lease({ total_paid: 250 }), '2026-03-10')
  assert.equal(l.arrears, 50)
  assert.equal(l.paid_until, '2026-03-01')
  assert.equal(l.partial, 50)
  assert.equal(nextPayment(lease({ total_paid: 250 }), 1, '2026-03-10').amount, 50)
})

test('paying ahead gives credit and pushes paid-until forward', () => {
  const l = ledger(lease({ total_paid: 600 }), '2026-01-15')
  assert.equal(l.credit, 500)
  assert.equal(l.paid_until, '2026-07-01')
  assert.equal(l.status, 'paid')
})

test('old months keep their old rate after a rent change (James)', () => {
  const james = lease({
    start_date: '2021-01-01',
    schedule: [{ effective_from: '2021-01-01', monthly_rent: 300000 }, { effective_from: '2025-01-01', monthly_rent: 350000 }],
    total_paid: 22800000,
  })
  const l = ledger(james, '2026-10-29')
  assert.equal(l.charged, 48 * 300000 + 22 * 350000)
  assert.equal(l.credit, 700000)
  assert.equal(l.paid_until, '2027-01-01')
  assert.equal(chargedBetween(james, '2025-01-01', '2026-01-01', '2026-10-29'), 12 * 350000)
})

test('a tenant who left still owes what was due before leaving (Kibabage)', () => {
  const k = lease({ start_date: '2025-05-21', end_date: '2026-04-21', total_paid: 8000000,
    schedule: [{ effective_from: '2025-05-21', monthly_rent: 800000 }] })
  const l = ledger(k, '2026-10-29')
  assert.equal(l.months_charged, 11)
  assert.equal(l.status, 'ended')
  assert.equal(l.arrears, 800000)
  assert.equal(l.paid_until, '2026-03-21')
})

test('waivers settle a balance; extra charges add to it', () => {
  assert.equal(ledger(lease({ total_paid: 250, total_adjustments: -50 }), '2026-03-10').balance, 0)
  assert.equal(ledger(lease({ total_paid: 300, total_adjustments: 20 }), '2026-03-10').arrears, 20)
})

test('statement runs the balance in date order', () => {
  const s = statement(lease(), [{ id: 1, paid_on: '2026-01-01', amount: 150 }], [{ id: 1, adjusted_on: '2026-02-05', amount: -50, reason: 'discount' }], [], '2026-02-10')
  assert.deepEqual(s.rows.map((r) => [r.kind, r.balance]), [['rent', 100], ['payment', -50], ['rent', 50], ['adjustment', 0]])
})

test('next payment: due when the money runs out, for the rest of that month', () => {
  const settled = ledger(lease({ total_paid: 300 }), '2026-03-10')
  assert.equal(settled.next_due, '2026-04-01')
  assert.equal(settled.next_amount, 100)
  const short = ledger(lease({ total_paid: 250 }), '2026-03-10')
  assert.equal(short.next_due, '2026-03-01')
  assert.equal(short.next_amount, 50)
  assert.equal(ledger(lease({ total_paid: 300, end_date: '2026-03-31' }), '2026-05-01').next_due, null)
})
