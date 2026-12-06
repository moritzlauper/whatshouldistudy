import { after, NextResponse } from 'next/server'
import { fromStripeAmount } from '@/lib/pricing.ts'
import type { Price } from '@/lib/pricing.ts'
import { paymentMode, signToken, verifyToken } from '@/lib/server/token.ts'
import { countUsage } from '@/lib/server/usage.ts'
import { eventCounter } from '@/lib/usage-stats.ts'
import { USAGE_OPTOUT_HEADER } from '@/lib/usage-optout.ts'

/** Exchanges a paid Checkout session for an unlock token, plus what the page needs to count the sale. */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams
  const sid = params.get('session_id') ?? ''
  // renew=1 replaces a stored token the server no longer accepts (lib/unlock-renew.ts). Stripe is asked as after a
  // purchase, but it is no sale: nothing is counted and no price goes back for measurement.
  const renew = params.get('renew') === '1'
  const mode = paymentMode()
  if (mode === 'off') return NextResponse.json({ error: 'Payments are not configured.' }, { status: 503 })

  let sale: { price?: Price } = {}
  if (mode === 'stripe') {
    if (!/^cs_[A-Za-z0-9_]+$/.test(sid)) return NextResponse.json({ error: 'Invalid session.' }, { status: 400 })
    const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${sid}`, {
      headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}` },
      cache: 'no-store',
    })
    const s = (await res.json()) as { payment_status?: string; amount_total?: number; currency?: string }
    if (!res.ok || s.payment_status !== 'paid') return NextResponse.json({ error: 'Payment not completed.' }, { status: 402 })
    sale = {
      price: typeof s.amount_total === 'number' && s.currency ? fromStripeAmount(s.amount_total, s.currency) : undefined,
    }
  }
  const signed = signToken(mode === 'stripe' ? sid : 'free')
  if (!signed) return NextResponse.json({ error: 'WSIS_TOKEN_SECRET is not set.' }, { status: 500 })
  // Only paid sessions; a reload of the thank-you page counts again. A browser with measurement switched off is not counted.
  if (mode === 'stripe' && !renew && req.headers.get(USAGE_OPTOUT_HEADER) !== '1') after(() => countUsage([eventCounter('unlock')]))
  return NextResponse.json(renew ? signed : { ...signed, ...sale }, { headers: { 'Cache-Control': 'no-store' } })
}

/** Checks a token from a shared link; nothing is stored. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { token?: string } | null
  return NextResponse.json({ ok: !!verifyToken(body?.token) }, { headers: { 'Cache-Control': 'no-store' } })
}
