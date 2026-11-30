'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { newOrderSeed } from '@/lib/engine/questionnaire.ts'
import { update, useAppState } from '@/lib/store.ts'
import { QuestionnaireForm } from './questionnaire-form.tsx'
import { useSite } from './site-context.tsx'

/** Normal product flow keeps answers on the device; the counselling session uses its own memory. */
export function Questionnaire() {
  const { t, r } = useSite()
  const { answers } = useAppState()
  // The item order is set from the stored state itself, never from a first render that has not read it yet.
  useEffect(() => {
    update((s) => (s.answers.order !== undefined ? s : { ...s, answers: { ...s.answers, order: newOrderSeed() } }))
  }, [])
  return (
    <QuestionnaireForm
      answers={answers}
      seed={false}
      onChange={(next) => update((s) => ({ ...s, answers: next }))}
      done={<Link href={r.results} className="btn btn-primary btn-lg">{t.start.seeResult}</Link>}
    />
  )
}
