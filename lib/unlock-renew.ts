'use client'

import { withBase } from './site.ts'
import { getState, update } from './store.ts'

/**
 * Replaces a stored unlock token the server no longer accepts, for example after WSIS_TOKEN_SECRET changed.
 * The token carries the Stripe Checkout session it was issued for, and /api/unlock gives a token to any paid
 * session, so this grants nothing the buyer did not already have. Checked once per page load.
 */
let pending: Promise<string | null> | null = null

export function renewedUnlockToken(): Promise<string | null> {
  pending ??= renew()
  return pending
}

async function renew(): Promise<string | null> {
  const stored = getState().unlock
  if (!stored || stored.expiresAt <= Date.now()) return null
  try {
    const check = await fetch(withBase('/api/unlock'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: stored.token }),
    })
    if (((await check.json()) as { ok?: boolean }).ok) return stored.token
    const sid = tokenSession(stored.token)
    if (!sid) return stored.token
    const res = await fetch(withBase(`/api/unlock?session_id=${encodeURIComponent(sid)}&renew=1`))
    const j = (await res.json()) as { token?: string; expiresAt?: number }
    if (!j.token || !j.expiresAt) return stored.token
    update((s) => ({ ...s, unlock: { token: j.token!, expiresAt: j.expiresAt! } }))
    return j.token
  } catch {
    return stored.token
  }
}

/** The Stripe Checkout session in a token's payload; null for organisation and free tokens. */
export function tokenSession(token: string): string | null {
  try {
    const body = token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/')
    const sid = (JSON.parse(atob(body)) as { sid?: unknown }).sid
    return typeof sid === 'string' && /^cs_[A-Za-z0-9_]+$/.test(sid) ? sid : null
  } catch {
    return null
  }
}
