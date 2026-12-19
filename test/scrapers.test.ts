import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { rankInstitutions } from '../scrapers/ch-openalex.ts'
import { fieldsForCip, FIXTURES } from '../scrapers/lib/common.ts'
import { programmeId } from '../lib/programmes.ts'
import type { Programme } from '../lib/programmes.ts'
import { feeFor } from '../lib/countries.ts'

const fixture = <T,>(name: string): T => JSON.parse(readFileSync(join(FIXTURES, name), 'utf8')) as T

test('CIP codes map to fields, longest prefix first', () => {
  assert.deepEqual(fieldsForCip('1107'), ['computer-science'])
  assert.deepEqual(fieldsForCip('11.07'), ['computer-science'])
  assert.deepEqual(fieldsForCip('1402'), ['aerospace-engineering'])
  assert.deepEqual(fieldsForCip('5112'), ['medicine'])
  assert.deepEqual(fieldsForCip('1301'), ['education'])
  assert.deepEqual(fieldsForCip('9999'), [])
})

test('OpenAlex research ranking per field and country', () => {
  const ranked = rankInstitutions(fixture('openalex-institutions.json'))
  assert.ok(Object.values(ranked).some((r) => r.CH?.length))
  assert.ok(Object.values(ranked).every((r) => Object.keys(r).every((cc) => cc === 'CH')))
})

test('programme ids are stable and fees follow the student origin', () => {
  assert.equal(programmeId(['us', 1, '1107', 'bachelor']), programmeId(['us', 1, '1107', 'bachelor']))
  assert.notEqual(programmeId(['us', 1, '1107', 'bachelor']), programmeId(['us', 1, '1107', 'master']))
  const swiss = { country: 'CH', tuition: { currency: 'CHF', domestic: 1500, international: 3000 } } as Programme
  assert.equal(feeFor(swiss, 'ch')?.amount, 1500)
  assert.equal(feeFor(swiss, 'eu')?.amount, 3000)
})
