'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { newOrderSeed, resultsReady } from '@/lib/engine/questionnaire.ts'
import { update, useAppState } from '@/lib/store.ts'
import { QuestionnaireForm } from './questionnaire-form.tsx'
import { useSite } from './site-context.tsx'

/** Normal product flow keeps answers on the device; the counselling session uses its own memory. */
export function Questionnaire() {
  const { t, r } = useSite()
  const { answers, summaries } = useAppState()
  // The item order is set from the stored state itself, never from a first render that has not read it yet.
  useEffect(() => {
    update((s) => (s.answers.order !== undefined ? s : { ...s, answers: { ...s.answers, order: newOrderSeed() } }))
  }, [])
  // Imported data alone can already carry a result, as on the rest of the start page.
  const ready = resultsReady(answers, Object.values(summaries).filter(Boolean).length)
  return (
    <QuestionnaireForm
      answers={answers}
      seed={false}
      ready={ready}
      onChange={(next) => update((s) => ({ ...s, answers: next }))}
      done={<Link href={r.results} className="btn btn-primary btn-lg">{t.start.seeResult}</Link>}
      exit={<Link href={r.results} className="font-bold text-accent underline-offset-2 hover:underline">{t.start.seeResult}</Link>}
    />
  )
}
