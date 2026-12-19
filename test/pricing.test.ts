import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ORG_PRICES, ORG_TIERS, PRICES, TRIAL_DAYS, formatPrice, orgBilled, orgPrice, REPORT_PRICE, stripeAmount } from '../lib/pricing.ts'

test('Stripe amounts use the right unit', () => {
  assert.equal(stripeAmount({ amount: 15, currency: 'CHF' }), 1500)
  assert.equal(stripeAmount({ amount: 2300, currency: 'JPY' }), 2300)
  assert.equal(stripeAmount({ amount: 5990, currency: 'HUF' }), 599000)
  assert.match(formatPrice({ amount: 15, currency: 'CHF' }, 'de-CH'), /CHF\s?15/)
})

test('the report costs CHF 19', () => {
  assert.deepEqual(REPORT_PRICE, { currency: 'CHF', amount: 19 })
  assert.equal(stripeAmount(REPORT_PRICE), 1900)
})

test('organisation plans are not discounted', () => {
  assert.deepEqual(orgPrice('school', 'year'), { currency: 'CHF', amount: 174 })
})

test('organisation plans cover every currency, and monthly billing costs about 17% more', () => {
  for (const tier of ORG_TIERS) {
    for (const cur of Object.keys(PRICES)) {
      const year = ORG_PRICES[tier].year[cur]
      const month = ORG_PRICES[tier].month[cur]
      assert.ok(year > 0 && month > 0, `${tier} ${cur}`)
      const saving = 1 - year / month
      assert.ok(saving > 0.14 && saving < 0.2, `${tier} ${cur}: ${saving}`)
    }
  }
  assert.deepEqual(orgBilled('school', 'year'), { currency: 'CHF', amount: 2088 })
  assert.deepEqual(orgBilled('school', 'month'), { currency: 'CHF', amount: 209 })
})

test('organisation plans offer a 14-day free trial', () => {
  assert.equal(TRIAL_DAYS, 14)
  assert.deepEqual(ORG_TIERS, ['counsellor', 'school', 'institution'])
})
