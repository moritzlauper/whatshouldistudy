'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import type { QuestionnaireAnswers } from '@/lib/engine/types.ts'
import { instrumentText } from '@/lib/site/assessment-text.ts'
import { bandText, fitText } from '@/lib/site/fit-text.ts'
import { ASKED_SUBJECTS, interestList, isLikert, newOrderSeed, questionnaireReady } from '@/lib/engine/questionnaire.ts'
import type { LikertItem } from '@/lib/engine/questionnaire.ts'
import { GRADE_BANDS, GRADE_SCALE_IDS, defaultGradeScale } from '@/lib/engine/grades.ts'
import type { GradeScaleId } from '@/lib/engine/grades.ts'
import type { SubjectKey } from '@/lib/taxonomy/fields.ts'
import { subjectLabel } from '@/lib/site/labels.ts'
import { useSite } from './site-context.tsx'

/*
 * One question per screen on phones, six stable rows per block on desktop:
 * - no answer is forced: required answers raise dropout (Stieger, Reips & Voracek, 2007);
 * - a tap answers and moves on: shorter, with no worse data (Hays et al., 2010);
 * - progress comes in short rounds, so the first feedback is quick: slow early progress raises dropout,
 *   a constant bar alone does not lower it (Villar, Callegaro & Yang, 2013);
 * - the item order stays the person's own random order, as the attention checks and the run count need it.
 */

type Step =
  | { part: 'interests'; item: LikertItem; round: number }
  | { part: 'subjects'; key: SubjectKey; round: number }
  | { part: 'grade'; round: number }
  | { part: 'done'; round: number }
type Grades = QuestionnaireAnswers['grades']

/** Rounds of about a dozen questions, each with its own segment of the bar. */
const ROUND = 12
/** Long enough to see the chosen answer light up, short enough not to wait for it. */
const ADVANCE_MS = 240
const DESKTOP_BLOCK = 6
const DESKTOP_QUERY = '(min-width: 1024px)'
const desktopSnapshot = () => window.matchMedia(DESKTOP_QUERY).matches
const serverDesktopSnapshot = () => false
function subscribeDesktop(change: () => void) {
  const media = window.matchMedia(DESKTOP_QUERY)
  media.addEventListener('change', change)
  return () => media.removeEventListener('change', change)
}
/** About four seconds a question, for the time still to go. */
const SECONDS_PER_STEP = 4
const COLOR = { interests: 'var(--pink)', subjects: 'var(--lime)', grade: 'var(--sky)', done: 'var(--lime)' } as const

function buildSteps(interests: LikertItem[]): Step[] {
  const rounds = Math.ceil(interests.length / ROUND)
  // Even rounds: 47 questions give 12, 12, 12 and 11.
  const size = Math.ceil(interests.length / rounds)
  return [
    ...interests.map((item, i) => ({ part: 'interests' as const, item, round: Math.floor(i / size) })),
    ...ASKED_SUBJECTS.map((key) => ({ part: 'subjects' as const, key, round: rounds })),
    { part: 'grade' as const, round: rounds + 1 },
    { part: 'done' as const, round: rounds + 2 },
  ]
}

/** Blocks stay inside a stage, including the shorter final interests/subjects blocks. */
function blockBounds(steps: Step[], index: number) {
  const round = steps[index].round
  const first = steps.findIndex((s) => s.round === round)
  const start = first + Math.floor((index - first) / DESKTOP_BLOCK) * DESKTOP_BLOCK
  const end = Math.min(start + DESKTOP_BLOCK, steps.findIndex((s) => s.round > round))
  return { start, end }
}

const motionOk = () => typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function QuestionnaireForm({ answers: a, onChange, seed = true, ready, done, exit }: {
  answers: QuestionnaireAnswers
  onChange: (answers: QuestionnaireAnswers) => void
  /** Set the item order here; a parent that keeps the answers in a store sets it from the stored state instead. */
  seed?: boolean
  /** Whether the answers are enough for what follows; by default the result's own rule. */
  ready?: boolean
  /** What the last screen offers once the answers are enough, e.g. the way to the result. */
  done?: ReactNode
  /** A small way out under each question once the answers are enough, e.g. a link to the result. */
  exit?: ReactNode
}) {
  const { t, locale } = useSite()
  const f = fitText(locale)
  const desktop = useSyncExternalStore(subscribeDesktop, desktopSnapshot, serverDesktopSnapshot)
  // Each person gets an item order of their own before the first answer.
  useEffect(() => {
    if (seed && a.order === undefined) onChange({ ...a, order: newOrderSeed() })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const steps = useMemo(() => buildSteps(interestList(a.order)), [a.order])
  const last = steps.length - 1
  const answered = (s: Step) =>
    s.part === 'interests' ? isLikert(a.interests?.[s.item.id]) : s.part === 'subjects' ? isLikert(a.subjects?.[s.key]?.enjoy) : false
  const firstOpen = () => steps.findIndex((s) => (s.part === 'interests' || s.part === 'subjects') && !answered(s))

  const [index, setIndex] = useState(0)
  const [view, setView] = useState<'card' | 'overview'>('card')
  // Explicitly skipped questions stay optional when desktop looks for gaps in the current block.
  const skipped = useRef(new Set<number>())
  useEffect(() => { skipped.current.clear() }, [a.order])
  // Reached by answering or skipping, not by a jump: only then a new stage is worth a note.
  const [stepped, setStepped] = useState(false)
  // Coming back: continue at the first open question, once the saved answers and their order are there.
  const placed = useRef(false)
  useEffect(() => {
    if (placed.current || a.order === undefined) return
    placed.current = true
    const open = firstOpen()
    setIndex(open < 0 ? last : open)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.order])

  const card = useRef<HTMLDivElement>(null)
  // Desktop shortcuts belong to this form. Start here only if the visitor has not focused anything else.
  useEffect(() => {
    if (desktop && document.activeElement === document.body) card.current?.focus({ preventScroll: true })
  }, [desktop])
  const lock = useRef(false)
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const cancelAdvance = () => {
    clearTimeout(advanceTimer.current)
    lock.current = false
  }
  useEffect(() => () => clearTimeout(advanceTimer.current), [])
  // The page moves only as far as needed: the card's top out from under the sticky header, its answers above
  // the bottom edge. Measured once the new question is in the DOM; out of the long overview it jumps.
  const scrollAfter = useRef<ScrollBehavior | null>(null)
  useLayoutEffect(() => {
    const how = scrollAfter.current
    scrollAfter.current = null
    const el = card.current
    if (!how || !el) return
    const box = el.getBoundingClientRect()
    const header = 72
    const delta = box.top < header ? box.top - header : box.bottom > window.innerHeight ? Math.min(box.bottom - window.innerHeight + 12, box.top - header) : 0
    if (Math.abs(delta) > 4) window.scrollBy({ top: delta, behavior: how })
  }, [index, view])
  const go = (i: number, natural = false) => {
    cancelAdvance()
    // Stable desktop rows need no per-answer scrolling. Returning from the overview still finds the form.
    scrollAfter.current = view === 'overview' ? 'instant' : desktop ? null : motionOk() ? 'smooth' : 'instant'
    setStepped(natural)
    setIndex(Math.max(0, Math.min(last, i)))
    setView('card')
    if (desktop) card.current?.focus({ preventScroll: true })
  }
  const toggleOverview = () => {
    cancelAdvance()
    scrollAfter.current = 'instant'
    setStepped(false)
    setView(view === 'overview' ? 'card' : 'overview')
  }
  // A second tap while the answer lights up must not answer the next question.
  const later = (i: number) => {
    lock.current = true
    advanceTimer.current = setTimeout(() => {
      lock.current = false
      go(i, true)
    }, ADVANCE_MS)
  }

  const step = steps[Math.min(index, last)]
  const answer = (v: number, at = index) => {
    if (lock.current) return
    const target = steps[at]
    skipped.current.delete(at)
    if (target.part === 'interests') onChange({ ...a, interests: { ...(a.interests ?? {}), [target.item.id]: v } })
    else if (target.part === 'subjects') onChange({ ...a, subjects: { ...(a.subjects ?? {}), [target.key]: { enjoy: v } } })
    else return
    if (!desktop) {
      later(at + 1)
    } else if (answered(target)) {
      // Editing (including choosing the same value again) must keep the row and block in place.
      go(at)
    } else {
      const { start, end } = blockBounds(steps, at)
      const pending = Array.from({ length: end - start }, (_, offset) => start + offset)
        .filter((i) => i !== at && !answered(steps[i]) && !skipped.current.has(i))
      // Mouse users can answer in any order: finish the visible block before replacing it.
      go(pending.find((i) => i > at) ?? pending[0] ?? end, true)
    }
  }
  const skip = () => {
    if (lock.current) return
    skipped.current.add(index)
    go(index + 1, true)
  }
  // A subject the school does not teach stays empty, as before.
  const notTaught = () => {
    if (lock.current || step.part !== 'subjects') return
    const rest = { ...(a.subjects ?? {}) }
    delete rest[step.key]
    skipped.current.add(index)
    onChange({ ...a, subjects: rest })
    if (desktop && answered(step)) go(index)
    else go(index + 1, true)
  }
  const pickGrade = (g: Grades) => {
    if (lock.current) return
    onChange({ ...a, grades: g })
    later(index + 1)
  }

  // Keys 1 to 5 answer, the arrows go back and on; only while the card is on screen and nothing else has the keyboard.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || view !== 'card') return
      const el = e.target as HTMLElement | null
      if (el && (el.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName))) return
      if (desktop && (!el || !card.current?.contains(el))) return
      const box = card.current?.getBoundingClientRect()
      if (!box || !box.width || !box.height || box.bottom < 0 || box.top > window.innerHeight) return
      if (/^[1-5]$/.test(e.key) && (step.part === 'interests' || step.part === 'subjects')) {
        e.preventDefault()
        answer(Number(e.key))
      } else if (e.key === 'ArrowLeft' && index > 0) {
        e.preventDefault()
        go(index - 1)
      } else if (e.key === 'ArrowRight' && index < last) {
        e.preventDefault()
        if (desktop) skip()
        else go(index + 1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const enough = ready ?? questionnaireReady(a)
  const open = firstOpen()
  const rounds = steps[last].round
  const segments = Array.from({ length: rounds }, (_, r) => {
    const first = steps.findIndex((s) => s.round === r)
    const items = steps.filter((s) => s.round === r)
    const size = items.length
    const position = index >= first + size ? 1 : index <= first ? 0 : (index - first) / size
    // Reviewing an old answer changes focus, not the number of completed answers.
    const fill = desktop ? steps[first].part === 'grade' ? (a.grades ? 1 : position) : items.filter(answered).length / size : position
    return { r, color: COLOR[steps[first].part], fill }
  })
  const left = steps.slice(desktop ? 0 : index).filter((s) => (s.part === 'interests' || s.part === 'subjects') && !answered(s)).length
  const minutes = Math.max(1, Math.ceil((left * SECONDS_PER_STEP) / 60))
  // The stages are the segments of the bar; the header names the part and, below it, «Etappe 2 von 6 · noch etwa 4 Min.».
  const part = step.part === 'interests' ? t.q.tabs.interests : step.part === 'subjects' ? t.q.tabs.subjects : f.gradesCard
  const label = step.part === 'done' ? (enough ? t.q.doneTitle : t.q.almost) : part
  // Arriving at a new stage: a short note that the last one is done, without a screen of its own to click away.
  const cheer = stepped && step.part !== 'done' && step.round > 0 && index === steps.findIndex((s) => s.round === step.round)
    ? t.q.stageDone(step.round) : undefined
  const itemText = (it: LikertItem) => t.q.items?.[it.id] ?? it.text
  const spoken = step.part === 'interests' ? itemText(step.item) : step.part === 'subjects' ? subjectLabel(step.key, locale) : step.part === 'grade' ? f.gradesTitle : label
  const compact = desktop && view === 'card' && (step.part === 'interests' || step.part === 'subjects')

  // On a phone the card fills the small viewport (address bar shown, less the sticky header): it fits whether or not the browser bar folds away.
  return (
    <div ref={card} tabIndex={desktop ? 0 : undefined} role={desktop ? 'group' : undefined} aria-label={desktop ? label : undefined} aria-keyshortcuts={desktop && view === 'card' ? '1 2 3 4 5 ArrowLeft ArrowRight' : undefined} className="card flex min-h-[calc(100svh-5.5rem)] scroll-mt-20 flex-col overflow-hidden sm:min-h-0">
      <div className="flex items-center gap-2 bg-surface-2 px-3 pt-2.5">
        <button
          type="button"
          onClick={() => go(index - 1)}
          disabled={index === 0 || view === 'overview'}
          aria-label={t.q.back}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-soft-line text-lg font-bold transition hover:border-line disabled:opacity-30"
        >
          ←
        </button>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="truncate text-sm font-extrabold">{label}</div>
          {step.part !== 'done' && (cheer
            ? <div className="truncate text-xs font-bold text-good">{cheer}</div>
            : <div className="truncate text-xs text-muted">{t.q.stage(step.round + 1, rounds)} · {t.q.left(minutes)}</div>)}
        </div>
        <button type="button" onClick={toggleOverview} className="btn btn-ghost btn-sm shrink-0">
          {view === 'overview' ? t.q.toQuestion : t.q.overview}
        </button>
      </div>
      <div className="flex gap-1 border-b-2 border-line bg-surface-2 px-3 pb-2.5 pt-2" aria-hidden="true">
        {segments.map((s) => (
          <div key={s.r} className="h-2 flex-1 overflow-hidden rounded-full bg-surface">
            <div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${s.fill * 100}%`, background: s.color }} />
          </div>
        ))}
      </div>
      <p className="sr-only" aria-live="polite">{view === 'card' ? spoken : t.q.overview}</p>

      <div className={`flex flex-1 flex-col p-5 sm:min-h-[25rem] ${compact ? 'sm:p-4' : 'sm:p-8'}`}>
        <div key={view === 'card' && (step.part === 'interests' || step.part === 'subjects') ? `card-${step.part}` : `${view}-${step.part}`} className={`${compact ? '' : 'q-fade '}flex flex-1 flex-col`}>
          {view === 'overview' ? (
            <Overview steps={steps} answers={a} itemText={itemText} onPick={(i) => go(i)} />
          ) : compact ? (
            <DesktopQuestions
              steps={steps} index={index} answers={a} skipped={skipped.current} itemText={itemText}
              onAnswer={answer} onSelect={(i) => go(i)} onContinue={(i) => go(i, true)}
              onFocusRow={(i) => { setIndex(i); setStepped(false) }}
              extra={<>
                <button type="button" onClick={step.part === 'subjects' ? notTaught : skip} className="font-semibold text-muted underline-offset-2 hover:underline">{step.part === 'subjects' ? t.q.notTaught : t.q.skip} →</button>
                {enough && exit}
              </>}
            />
          ) : step.part === 'interests' ? (
            <Question
              prompt={t.q.hints.interests}
              text={itemText(step.item)}
              labels={t.q.likertInterest}
              value={a.interests?.[step.item.id]}
              color={COLOR.interests}
              onAnswer={answer}
              extra={<>
                <button type="button" onClick={skip} className="font-semibold text-muted underline-offset-2 hover:underline">{t.q.skip}</button>
                {enough && exit ? exit : <span className="hidden text-xs text-muted sm:inline">{t.q.keys}</span>}
              </>}
            />
          ) : step.part === 'subjects' ? (
            <Question
              prompt={t.q.subjectAsk}
              text={subjectLabel(step.key, locale)}
              labels={t.q.enjoyScale}
              value={a.subjects?.[step.key]?.enjoy}
              color={COLOR.subjects}
              onAnswer={answer}
              extra={<>
                <button type="button" onClick={notTaught} className="font-semibold text-muted underline-offset-2 hover:underline">{t.q.notTaught}</button>
                {enough && exit ? exit : <span className="hidden text-xs text-muted sm:inline">{t.q.keys}</span>}
              </>}
            />
          ) : step.part === 'grade' ? (
            <GradeStep answers={a} onPick={pickGrade} />
          ) : (
            <div className="flex flex-1 flex-col items-start justify-center gap-4">
              <div className="text-5xl" aria-hidden="true">{enough ? '🎉' : '✍️'}</div>
              <h3 className="font-display text-3xl sm:text-4xl">{enough ? t.q.doneTitle : t.q.almost}</h3>
              <p className="max-w-xl text-muted">{enough ? t.q.doneText : t.q.incomplete}</p>
              {enough ? done : open >= 0 && (
                <button type="button" onClick={() => go(open)} className="btn btn-primary">{t.q.toOpen}</button>
              )}
              <button type="button" onClick={() => setView('overview')} className="btn btn-ghost btn-sm">{t.q.review}</button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/** Six questions share a scale. Answering keeps the rows still and moves only the current marker. */
function DesktopQuestions({ steps, index, answers, skipped, itemText, onAnswer, onSelect, onContinue, onFocusRow, extra }: {
  steps: Step[]; index: number; answers: QuestionnaireAnswers; skipped: ReadonlySet<number>; itemText: (it: LikertItem) => string
  onAnswer: (value: number, index: number) => void; onSelect: (index: number) => void; onContinue: (index: number) => void; onFocusRow: (index: number) => void; extra: ReactNode
}) {
  const { t, locale } = useSite()
  const step = steps[index]
  const { start, end } = blockBounds(steps, index)
  const rows = steps.slice(start, end)
  const labels = step.part === 'subjects' ? t.q.enjoyScale : t.q.likertInterest
  const value = (s: Step) => s.part === 'interests' ? answers.interests?.[s.item.id] : s.part === 'subjects' ? answers.subjects?.[s.key]?.enjoy : undefined
  const completed = rows.filter((s) => isLikert(value(s))).length
  const handled = rows.every((s, i) => isLikert(value(s)) || skipped.has(start + i))
  const columns = 'grid grid-cols-[minmax(0,1fr)_minmax(22rem,0.9fr)] items-center gap-5'
  return (
    <div data-question-block className="flex flex-1 flex-col">
      <div className="mb-3 flex items-center justify-between gap-4">
        <p className="text-sm font-semibold text-muted">{step.part === 'subjects' ? t.q.subjectAsk : t.q.hints.interests}</p>
        <p className="text-xs font-semibold tabular-nums text-muted">{t.q.blockProgress(completed, rows.length)}</p>
      </div>
      <div className={`${columns} px-3 pb-2`} aria-hidden="true">
        <span className="text-xs text-muted">{t.q.blockRange(start + 1, start + rows.length)}</span>
        <div className="grid grid-cols-5 gap-2 text-center text-xs font-semibold text-muted">
          {labels.map((label, i) => <span key={i}><kbd className="mb-1 block font-sans text-sm font-bold text-ink">{i + 1}</kbd>{label}</span>)}
        </div>
      </div>
      <ol start={start + 1} className="divide-y divide-soft-line">
        {rows.map((s, offset) => {
          const at = start + offset
          const active = at === index
          const text = s.part === 'interests' ? itemText(s.item) : s.part === 'subjects' ? subjectLabel(s.key, locale) : ''
          return (
            <li key={at} aria-current={active ? 'step' : undefined} onFocusCapture={() => onFocusRow(at)} className={`${columns} min-h-13 rounded-lg border-l-[3px] py-1.5 pl-2.5 pr-3 ${active ? 'border-accent bg-accent-soft' : 'border-transparent'}`}>
              <button type="button" onClick={() => onSelect(at)} className="flex items-center gap-3 text-left text-sm leading-snug">
                <span aria-hidden="true" className={`w-5 shrink-0 text-center text-xs font-bold tabular-nums ${active ? 'text-accent' : 'text-muted'}`}>{at + 1}</span>
                <span className="font-medium">{text}</span>
              </button>
              <div role="group" aria-label={text} className="grid grid-cols-5 gap-2">
                {labels.map((label, i) => {
                  const on = value(s) === i + 1
                  return (
                    <button
                      key={i} type="button" aria-pressed={on} aria-label={`${i + 1} – ${label}`} title={label}
                      onClick={(e) => { if (e.detail < 2) onAnswer(i + 1, at) }}
                      className={`h-10 rounded-lg border-2 text-sm font-bold transition-colors ${on ? 'on-color border-line' : 'border-soft-line bg-surface hover:border-accent hover:bg-accent-soft'}`}
                      style={on ? { background: COLOR[s.part] } : undefined}
                    >{i + 1}</button>
                  )
                })}
              </div>
            </li>
          )
        })}
      </ol>
      <div className="mt-3 flex items-center justify-between gap-4 border-t border-soft-line pt-3">
        <p className="text-xs text-muted">
          <kbd className="rounded border border-soft-line bg-surface-2 px-1.5 py-0.5 font-sans font-bold text-ink">1–5</kbd> {t.q.desktopKeys}
        </p>
        <div className="flex shrink-0 items-center gap-4 text-sm">
          {extra}
          {handled && <button type="button" onClick={() => onContinue(end)} className="btn btn-ghost btn-sm">{t.q.nextBlock} →</button>}
        </div>
      </div>
    </div>
  )
}

/** One answer button: a number for the check items, the label for everyone; full width under the thumb on a phone. */
function Choice({ n, label, sub, on, color, onClick }: { n?: number; label: string; sub?: string; on: boolean; color: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={`flex min-h-12 items-center gap-3 rounded-2xl border-2 px-4 py-2 text-left font-bold transition active:scale-[0.98] sm:flex-col sm:justify-center sm:gap-1.5 sm:px-2 sm:py-4 sm:text-center ${on ? 'on-color -translate-y-0.5 border-line' : 'border-soft-line bg-surface hover:border-line'}`}
      style={on ? { background: color, boxShadow: '3px 3px 0 var(--shadow)' } : undefined}
    >
      {n !== undefined && (
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 font-display ${on ? 'border-line bg-white/60' : 'border-soft-line'}`}>{n}</span>
      )}
      <span className="leading-tight">
        {label}
        {sub && <span className="block text-xs font-semibold opacity-75">{sub}</span>}
      </span>
    </button>
  )
}

function Question({ prompt, text, labels, value, color, onAnswer, extra }: {
  prompt: string; text: string; labels: string[]; value?: number; color: string; onAnswer: (v: number) => void; extra: ReactNode
}) {
  return (
    <div className="flex flex-1 flex-col">
      <p className="text-sm font-semibold text-muted">{prompt}</p>
      {/* The answers sit at the foot of the card, so they stay put whatever the length of the question. */}
      <h3 key={text} className="q-fade mt-2 text-balance font-display text-[1.45rem] leading-tight sm:min-h-[5.75rem] sm:text-4xl">{text}</h3>
      <div className="mt-auto pt-6">
        <div role="radiogroup" aria-label={text} className="grid gap-2 sm:grid-cols-5">
          {labels.map((label, i) => (
            <Choice key={label} n={i + 1} label={label} on={value === i + 1} color={color} onClick={() => onAnswer(i + 1)} />
          ))}
        </div>
        <div className="mt-3 flex min-h-10 items-center justify-between gap-3 text-sm">{extra}</div>
      </div>
    </div>
  )
}

/** The band of the last maths grade, on the scale the person knows; kept out of the ranking. */
function GradeStep({ answers, onPick }: { answers: QuestionnaireAnswers; onPick: (g: Grades) => void }) {
  const { locale, site, intl } = useSite()
  const f = fitText(locale)
  const [scale, setScale] = useState<GradeScaleId>(answers.grades?.scale ?? defaultGradeScale(site))
  // Another scale means another band: nothing is chosen there until it is picked.
  const chosen = answers.grades?.scale === scale ? answers.grades.math : undefined
  return (
    <div className="flex flex-1 flex-col">
      <h3 className="text-balance font-display text-[1.45rem] leading-tight sm:text-4xl">{f.gradesTitle}</h3>
      <p className="mt-2 text-sm text-muted">{f.gradesHint}</p>
      <label className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted">
        {f.scale}
        <select value={scale} onChange={(e) => setScale(e.target.value as GradeScaleId)} className="input py-1">
          {GRADE_SCALE_IDS.map((id) => <option key={id} value={id}>{f.scales[id]}</option>)}
        </select>
      </label>
      <div className="mt-auto grid gap-2 pt-6 sm:grid-cols-4" role="radiogroup" aria-label={f.gradesTitle}>
        {GRADE_BANDS.map((band) => (
          <Choice key={band} label={f.bands[band]} sub={bandText(band, scale, intl)} on={chosen === band} color={COLOR.grade} onClick={() => onPick({ scale, math: band })} />
        ))}
        <Choice label={f.unknown} on={false} color={COLOR.grade} onClick={() => onPick(undefined)} />
      </div>
    </div>
  )
}

/** Every question with its answer, to look over and to jump back to; the notes on the instrument live here, not in the way. */
function Overview({ steps, answers, itemText, onPick }: { steps: Step[]; answers: QuestionnaireAnswers; itemText: (it: LikertItem) => string; onPick: (i: number) => void }) {
  const { t, locale, intl } = useSite()
  const f = fitText(locale)
  const info = instrumentText(locale)
  const row = (i: number, text: string, value: string | undefined) => (
    <li key={i}>
      <button type="button" onClick={() => onPick(i)} className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:text-accent">
        <span className="text-sm">{text}</span>
        <span className={`shrink-0 rounded-full border-2 px-2.5 text-sm font-bold ${value ? 'border-line' : 'border-soft-line text-muted'}`}>{value ?? '–'}</span>
      </button>
    </li>
  )
  const grade = answers.grades
  return (
    <div>
      <h3 className="font-display text-2xl">{t.q.tabs.interests}</h3>
      <p className="mt-1 text-xs text-muted">{info.interests}</p>
      <ol className="mt-2 divide-y-2 divide-soft-line">
        {steps.map((s, i) => (s.part === 'interests' ? row(i, itemText(s.item), answers.interests?.[s.item.id]?.toString()) : null))}
      </ol>
      <h3 className="mt-6 font-display text-2xl">{t.q.tabs.subjects}</h3>
      <p className="mt-1 text-xs text-muted">{info.subjects}</p>
      <ol className="mt-2 divide-y-2 divide-soft-line">
        {steps.map((s, i) => (s.part === 'subjects' ? row(i, subjectLabel(s.key, locale), answers.subjects?.[s.key]?.enjoy?.toString()) : null))}
      </ol>
      <ol className="mt-6 divide-y-2 divide-soft-line">
        {steps.map((s, i) => (s.part === 'grade' ? row(i, f.gradesTitle, grade ? `${f.bands[grade.math]} (${bandText(grade.math, grade.scale, intl)})` : undefined) : null))}
      </ol>
    </div>
  )
}
