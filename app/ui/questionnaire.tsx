'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { newOrderSeed, questionnaireProgress, resultsReady } from '@/lib/engine/questionnaire.ts'
import { getState, update, useAppState } from '@/lib/store.ts'
import { QuestionnaireForm } from './questionnaire-form.tsx'
import { useSite } from './site-context.tsx'

import { USAGE_STATS } from '@/lib/usage-stats.ts'
import { FIELDS } from '@/lib/taxonomy/fields.ts'
import { fieldName } from '@/lib/site/labels.ts'
import { studyText } from '@/lib/site/study-text.ts'
import { ActiveVisit } from '@/lib/study-visit.ts'
import { sendStudyGroup, setStudyPreference, studyEdit } from '@/lib/study-measure.ts'

/** Normal product flow keeps answers on the device; the counselling session uses its own memory. */
export function Questionnaire({ active }: { active: boolean }) {
  const { t, r, site, locale } = useSite()
  const [preference,setPreference] = useState('')
  const visit = useRef(new ActiveVisit())
  const text = studyText(locale)
  function interact() {
    if (USAGE_STATS && active && !document.hidden) visit.current.interact(performance.now())
  }
  useEffect(() => {
    if (!USAGE_STATS || !active) return
    function flush() {
      const group = visit.current.finish(performance.now(),questionnaireProgress(getState().answers).done)
      if (group) sendStudyGroup(site,group)
    }
    const visibility = () => { if (document.hidden) flush() }
    document.addEventListener('visibilitychange',visibility)
    window.addEventListener('pagehide',flush)
    window.addEventListener('blur',flush)
    return () => {
      document.removeEventListener('visibilitychange',visibility)
      window.removeEventListener('pagehide',flush)
      window.removeEventListener('blur',flush)
      flush()
    }
  }, [active,site])
  const { answers, summaries } = useAppState()
  // The item order is set from the stored state itself, never from a first render that has not read it yet.
  useEffect(() => {
    update((s) => (s.answers.order !== undefined ? s : { ...s, answers: { ...s.answers, order: newOrderSeed() } }))
  }, [])
  // Imported data alone can already carry a result, as on the rest of the start page.
  const ready = resultsReady(answers, Object.values(summaries).filter(Boolean).length)
  return (
    <div onPointerDownCapture={interact} onKeyDownCapture={interact} onWheelCapture={interact}>
    <QuestionnaireForm
      answers={answers}
      seed={false}
      ready={ready}
      onChange={(next) => {
        if (next.interests !== answers.interests || next.subjects !== answers.subjects) {
          studyEdit(site,next,preference)
          if (USAGE_STATS && active) visit.current.edit()
        }
        update((s) => ({ ...s, answers: next }))
      }}
      done={<>
        {USAGE_STATS && <label className="mb-4 block max-w-lg text-sm font-semibold">
          {text.preference}
          <select className="my-1 block w-full rounded-lg border border-line bg-surface p-2 text-ink" value={preference}
            onChange={event => { setPreference(event.target.value); setStudyPreference(site,event.target.value) }}>
            <option value="">{text.skip}</option>
            {FIELDS.map(f => ({ id:f.id, name:fieldName(f.id,locale) })).sort((a,b) => a.name.localeCompare(b.name,locale)).map(f =>
              <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
          <span className="font-normal text-muted">{text.hint}</span>
        </label>}
        <Link href={r.results} className="btn btn-primary btn-lg">{t.start.seeResult}</Link></>}
      exit={<Link href={r.results} className="font-bold text-accent underline-offset-2 hover:underline">{t.start.seeResult}</Link>}
    />
    </div>
  )
}
