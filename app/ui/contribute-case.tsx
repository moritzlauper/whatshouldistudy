'use client'

import { useState } from 'react'
import type { QuestionnaireAnswers, Results } from '@/lib/engine/types.ts'
import type { ValueKey } from '@/lib/taxonomy/fields.ts'
import { questionnaireCase } from '@/lib/questionnaire-case.ts'
import { caseText } from '@/lib/site/case-text.ts'
import { withBase } from '@/lib/site.ts'
import { getState, update } from '@/lib/store.ts'
import { useSite } from './site-context.tsx'

export function ContributeCase({ answers, results, visible, filters }: { answers: QuestionnaireAnswers; results: Results; visible: Results; filters: ValueKey[] }) {
  const { locale } = useSite()
  const t = caseText(locale)
  const data = questionnaireCase(answers, results, locale, filters, visible)
  const payload = JSON.stringify(data)
  const [reply,setReply] = useState<{ payload: string; state: 'saving'|'saved'|'failed' } | null>(null)
  const state = reply?.payload === payload ? reply.state : null
  async function contribute() {
    setReply({ payload, state: 'saving' })
    try {
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload))), b => b.toString(16).padStart(2,'0')).join('')
      const submit = async () => {
        const receipt = getState().caseReceipts?.[hash] ?? { ticket: new Date().toISOString().slice(0,7) + ':' + crypto.randomUUID(), saved: false }
        if (receipt.saved) return
        update(s => ({ ...s, caseReceipts: { ...s.caseReceipts, [hash]: receipt } }))
        const response = await fetch(withBase('/api/questionnaire-cases'), {
          method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
          headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ consent: true, ticket: receipt.ticket, data }),
        })
        if (!response.ok) throw new Error('save')
        update(s => s.caseReceipts?.[hash]?.ticket === receipt.ticket ? { ...s, caseReceipts: { ...s.caseReceipts, [hash]: { ...receipt, saved: true } } } : s)
      }
      if (navigator.locks) await navigator.locks.request('wsis:case:' + hash, submit)
      else await submit()
      setReply({ payload, state: 'saved' })
    } catch { setReply({ payload, state: 'failed' }) }
  }
  return <section className="card-sm mt-6 p-5">
    <h2 className="font-display text-xl">{t.title}</h2>
    <p className="mt-2 text-sm text-muted">{t.notice}</p>
    <button type="button" className="btn btn-ghost mt-3" disabled={state === 'saving' || state === 'saved'} onClick={contribute}>{t.send}</button>
    <p aria-live="polite" className="text-sm">{state && t[state]}</p>
  </section>
}
