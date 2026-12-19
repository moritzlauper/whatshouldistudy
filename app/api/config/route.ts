import { NextResponse } from 'next/server'
import { consentRule } from '@/lib/measure.ts'
import { REPORT_PRICE } from '@/lib/pricing.ts'
import { paymentMode, visitorCountry } from '@/lib/server/token.ts'

/** Payment mode, the site's price and whether the visitor's country asks for consent before measuring. */
export async function GET(req: Request) {
  const country = visitorCountry(req)
  const price = REPORT_PRICE
  return NextResponse.json({ payments: paymentMode(), price, consent: consentRule(country) }, { headers: { 'Cache-Control': 'private, no-store' } })
}
