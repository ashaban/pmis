import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addMonths, daysBetween, wholeMonths } from '../src/lib/dates.js'

test('addMonths clamps to the end of shorter months', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28')
  assert.equal(addMonths('2024-01-31', 1), '2024-02-29')
  assert.equal(addMonths('2026-03-13', 6), '2026-09-13')
  assert.equal(addMonths('2026-10-14', 6), '2027-04-14')
  assert.equal(addMonths('2026-01-15', -2), '2025-11-15')
})

test('daysBetween and wholeMonths', () => {
  assert.equal(daysBetween('2026-10-13', '2026-10-29'), 16)
  assert.equal(daysBetween('2026-10-29', '2026-10-13'), -16)
  assert.equal(wholeMonths('2026-01-13', '2026-03-12'), 1)
  assert.equal(wholeMonths('2026-01-13', '2026-03-13'), 2)
})
