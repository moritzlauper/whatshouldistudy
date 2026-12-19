/** Prices of the Swiss report and organisation plans. */
export const PRICES = { CHF: 19 }

/** Stripe's zero-decimal currencies among ours (amounts are sent in major units). */
const ZERO_DECIMAL = new Set(['JPY', 'KRW'])

export interface Price {
  amount: number
  currency: string
}

export const REPORT_PRICE: Price = { amount: PRICES.CHF, currency: 'CHF' }

/** Amount in Stripe's smallest unit. ISK and HUF use two decimals in Stripe's API. */
export function stripeAmount(p: Price): number {
  return ZERO_DECIMAL.has(p.currency) ? p.amount : Math.round(p.amount * 100)
}

/** Back from Stripe's smallest unit, e.g. amount_total of a Checkout session. */
export function fromStripeAmount(amount: number, currency: string): Price {
  const cur = currency.toUpperCase()
  return { currency: cur, amount: ZERO_DECIMAL.has(cur) ? amount : amount / 100 }
}

export function formatPrice(p: Price, locale = 'en'): string {
  try {
    // Show whole amounts without decimals and fractional amounts with two digits.
    const digits = Number.isInteger(p.amount) ? 0 : 2
    return new Intl.NumberFormat(locale, { style: 'currency', currency: p.currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(p.amount)
  } catch {
    return `${p.amount} ${p.currency}`
  }
}

/**
 * Plans for organisations (schools, counselling services, universities): a
 * number of full reports a month for their students. Billed yearly by default;
 * monthly billing costs about 17% more (two months free on the yearly plan).
 * Amounts are per month in major units, derived from the same local price
 * levels as PRICES. scripts/stripe-setup.ts creates the matching Stripe prices.
 */
export type OrgTier = 'counsellor' | 'school' | 'institution'
export type Interval = 'year' | 'month'

export const ORG_TIERS: OrgTier[] = ['counsellor', 'school', 'institution']

/** Full reports per calendar month; null is unlimited. */
export const ORG_REPORTS: Record<OrgTier, number | null> = { counsellor: 100, school: 1000, institution: null }

/** Free trial on every organisation plan; each plan's normal monthly limit applies. */
export const TRIAL_DAYS = 14

export const ORG_PRICES: Record<OrgTier, Record<Interval, Record<string, number>>> = {
  counsellor: {
    year: { CHF: 49 },
    month: { CHF: 59 },
  },
  school: {
    year: { CHF: 174 },
    month: { CHF: 209 },
  },
  institution: {
    year: { CHF: 474 },
    month: { CHF: 569 },
  },
}

/** Monthly Swiss-franc amount for the selected billing interval. */
export function orgPrice(tier: OrgTier, interval: Interval): Price {
  const table = ORG_PRICES[tier][interval]
  return { currency: 'CHF', amount: table.CHF }
}

/** What Stripe bills per interval: twelve months at once on the yearly plan. */
export const orgBilled = (tier: OrgTier, interval: Interval): Price => {
  const p = orgPrice(tier, interval)
  return interval === 'year' ? { ...p, amount: p.amount * 12 } : p
}

/** Lookup keys of the Stripe prices; scripts/stripe-setup.ts moves them to a new price when amounts change. */
export const REPORT_LOOKUP_KEY = 'wsis_report'
export const orgLookupKey = (tier: OrgTier, interval: Interval) => `wsis_org_${tier}_${interval}`
