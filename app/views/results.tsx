'use client'

import { withBase } from '@/lib/site.ts'
import Link from 'next/link'
import { professionalText } from '@/lib/site/professional-text.ts'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ContributeCase } from '../ui/contribute-case.tsx'
import { USAGE_STATS } from '@/lib/usage-stats.ts'
import { activeStudying, effectiveSummaries, useAppState } from '@/lib/store.ts'
import { decodeSnapshot, encodeSnapshot, sharedParam } from '@/lib/share.ts'
import type { Snapshot } from '@/lib/share.ts'
import { score, sourceProfile } from '@/lib/engine/scoring.ts'
import { questionnaireProgress, resultsReady } from '@/lib/engine/questionnaire.ts'
import { userTopics } from '@/lib/engine/topics.ts'
import { SUMMARY_VERSION } from '@/lib/engine/accumulate.ts'
import type { FieldMatch, Grades, Preferences, Results, SourceSummary } from '@/lib/engine/types.ts'
import type { FieldStat } from '@/lib/programmes.ts'
import { FIELDS, FIELD_BY_ID, RIASEC_KEYS, VALUE_KEYS } from '@/lib/taxonomy/fields.ts'
import { BASIC_KEYS } from '@/lib/taxonomy/basic-interests.ts'
import { basicLabel } from '@/lib/site/basic-labels.ts'
import type { SubjectKey, ValueKey } from '@/lib/taxonomy/fields.ts'
import { fieldBlurb, fieldCareers, fieldName, fmtNumber, groupLabel, riasecLabel, subjectLabel, valueLabel } from '@/lib/site/labels.ts'
import { cleanGrades, feasibility } from '@/lib/engine/grades.ts'
import { bandText, fitText } from '@/lib/site/fit-text.ts'
import { insightText, reasonText } from '@/lib/site/explain.ts'
import { Hexagon } from '../ui/hexagon.tsx'
import { Programmes, TopProgrammes } from '../ui/programmes.tsx'
import { ContentAnalysisPanel } from '../ui/content-analysis.tsx'
import { ReportOffer } from '../ui/report-offer.tsx'
import { InstitutionTypeSelect, StudyingControl } from '../ui/prefs-form.tsx'
import { Earnings } from '../ui/earnings.tsx'
import { Contributions } from '../ui/contributions.tsx'
import { Price, useConfig } from '../ui/price.tsx'
import { SALES_PAUSED } from '@/lib/site/config.ts'
import { withdrawalText } from '@/lib/site/withdrawal-text.ts'
import { Burst, Sparkle } from '../ui/shapes.tsx'
import { useSite } from '../ui/site-context.tsx'
import { measureResult } from '@/lib/measure.ts'
import { measureResultShown } from '@/lib/product-measure.ts'

const CARD_COLORS = ['var(--pink)', 'var(--sky)', 'var(--lime)', 'var(--yellow)', 'var(--orange)', 'var(--violet)']

export function ResultsView() {
  const k = useSite()
  const { t, r, locale, intl } = k
  const state = useAppState()
  const studying = activeStudying(state)
  const config = useConfig(k.site)
  const [stats, setStats] = useState<Record<string, FieldStat>>({})
  const [mounted, setMounted] = useState(false)
  const measured = useRef(false)
  // A result opened from a shared link: undefined until checked, then the snapshot, null or 'broken'.
  const [shared, setShared] = useState<Snapshot | null | 'broken' | undefined>(undefined)
  const [sharedPaid, setSharedPaid] = useState(false)
  useEffect(() => {
    const read = () => {
      const code = sharedParam(window.location.hash)
      if (!code) return setShared(null)
      const snap = decodeSnapshot(code)
      setShared(snap ?? 'broken')
      if (snap?.token) {
        fetch(withBase('/api/unlock'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: snap.token }) })
          .then((res) => res.json())
          .then((j: { ok?: boolean }) => setSharedPaid(!!j.ok))
          .catch(() => {})
      }
    }
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  useEffect(() => {
    setMounted(true)
    fetch(withBase('/api/stats'))
      .then((res) => res.json())
      .then((j: { stats: Record<string, FieldStat> }) => setStats(j.stats ?? {}))
      .catch(() => {})
  }, [])

  const isShared = !!shared && shared !== 'broken'
  const summaries = isShared ? [] : effectiveSummaries(state)
  const calculated = useMemo(() => {
    if (!mounted || shared === undefined || isShared) return null
    const swiss = k.site === 'ch' || (k.site === 'global' && state.prefs.countries.includes('CH'))
    const fieldStats = Object.fromEntries(Object.entries(stats).map(([id, s]) => [id, { salaryPercentile: swiss ? (s.chSalaryPercentile ?? s.salaryPercentile) : s.salaryPercentile }]))
    const input = { answers: state.answers, fieldStats, studying, locale }
    const current = score({ ...input, summaries })
    const ai = state.contentAnalysis
    if (!ai || ai.baseCollectedAt !== state.summaries.takeout?.collectedAt) return { current }
    const rawSummaries = Object.values(state.summaries).filter((s): s is SourceSummary => !!s)
    const withAnalysis = ai.enabled ? summaries : effectiveSummaries({ ...state, contentAnalysis: { ...ai, enabled: true } })
    const original = ai.enabled ? score({ ...input, summaries: rawSummaries }) : current
    const enhanced = ai.enabled ? current : score({ ...input, summaries: withAnalysis })
    // The programmes before and after the analysis, each with the topics its side gave.
    const programmes = {
      before: { results: original, topics: userTopics(rawSummaries, studying) },
      after: { results: enhanced, topics: userTopics(withAnalysis, studying) },
    }
    return { current, comparison: { before: original.fields, after: enhanced.fields }, programmes }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, state, stats, shared, locale])
  const own = calculated?.current ?? null
  const results = isShared ? (shared as Snapshot).results : own
  const topics = useMemo(() => (own ? userTopics(summaries, studying) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [own])
  const prefs: Preferences = isShared ? { ...state.prefs, institutionType: undefined, ...(shared as Snapshot).prefs } : state.prefs
  // Values are a filter the person sets, not part of the fit. Preselected: what they rated essential.
  const [valueFilter, setValueFilter] = useState<ValueKey[] | null>(null)
  const grades = isShared ? undefined : cleanGrades(state.answers.grades) ?? undefined
  // The step from analysis to result, for ads and the usage counters: that it happened, nothing of what it says.
  useEffect(() => {
    if (shared === null && own && !measured.current && resultsReady(state.answers, summaries.length)) {
      measured.current = true
      measureResult()
      measureResultShown(own)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [own])

  if (shared === 'broken') {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <Burst className="mx-auto" size={90} />
        <h1 className="mt-6 font-display text-4xl">{t.share.broken}</h1>
        <Link href={r.start} className="btn btn-primary btn-lg mt-8">
          {t.share.own}
        </Link>
      </div>
    )
  }

  if (!mounted || !results) return <div className="animate-soft mx-auto max-w-6xl px-4 py-24 font-display text-3xl text-muted sm:px-6">{t.results.calculating}</div>

  const hasInput = isShared || resultsReady(state.answers, summaries.length)
  if (!hasInput) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <Burst className="mx-auto" size={90} />
        <h1 className="mt-6 font-display text-5xl">{t.results.nothingTitle}</h1>
        <p className="mt-4 text-lg text-muted">{t.results.nothingText}</p>
        <Link href={`${r.start}#${r.anchors.questionnaire}`} className="btn btn-primary btn-lg mt-8">
          {t.misc.start}
        </Link>
      </div>
    )
  }

  const activeValues = valueFilter ?? []
  const filterable = results.fields.every((m) => m.offers)
  const kept = filterable && activeValues.length ? results.fields.filter((m) => activeValues.every((key) => m.offers!.includes(key))) : results.fields
  // With nothing left the filter would empty the page: it is shown as not applicable instead.
  const view: Results = kept.length && kept !== results.fields ? { ...results, fields: kept } : results
  const [first, ...rest] = view.fields
  const top = rest.slice(0, 9)
  // Place 1 belongs to the paid report; the other places stay free. Without
  // payments set up on this deployment there is nothing to pay, so it's open.
  const paid = !!state.unlock && state.unlock.expiresAt > Date.now()
  const unlocked = (isShared ? sharedPaid : paid) || config?.payments === 'off'
  const sourceList = results.sources.map((s) => t.sourceNames[s.id] ?? s.label).join(', ') || t.results.yourAnswers
  // Without imports there are no signals to count: name the answers instead of «0 signals».
  const heading = results.sources.length
    ? t.results.signalsFrom(fmtNumber(results.dataPoints, intl), sourceList)
    : isShared ? t.results.fromQuestionnaire : t.results.fromAnswers(questionnaireProgress(state.answers).done)
  const selling = !unlocked && !isShared

  // The programmes: the main thing once paid, behind the free fields before.
  const programmesBlock = (
    <>
      {!isShared && (
        <div className="card-sm mt-6 grid gap-2 p-4 sm:grid-cols-[1fr_1.2fr] sm:items-center">
          <div>
            <div className="font-bold">{t.prefs.institutionType}</div>
            <div className="text-xs text-muted">{t.prefs.institutionTypeHint}</div>
          </div>
          <InstitutionTypeSelect />
        </div>
      )}
      {/* Locked, the top list would only repeat the offer and the purchase box. */}
      {!selling && (
        <TopProgrammes results={view} prefs={prefs} topics={topics} unlocked={unlocked} shared={isShared}
          token={isShared ? ((shared as Snapshot).token ?? null) : paid ? state.unlock!.token : null} />
      )}
      <Programmes results={view} prefs={prefs} topics={topics} hideFirst={!unlocked} shared={isShared} />
    </>
  )
  const nextFields = (
    <section className="mt-16">
      <h2 className="font-display text-4xl">{t.results.next}</h2>
      {top.some((m) => m.tier) && <p className="mt-2 max-w-2xl text-sm text-muted">{fitText(locale).tierNote}</p>}
      <div className="mt-7 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {top.map((m, i) => (
          <FieldCard key={m.id} m={m} rank={i + 2} stat={stats[m.id]} color={CARD_COLORS[i % CARD_COLORS.length]} grades={grades} />
        ))}
      </div>
    </section>
  )

  return (
    <div className={`mx-auto max-w-6xl px-4 pt-12 sm:px-6 ${selling ? 'pb-32 lg:pb-10' : 'pb-10'}`}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-semibold text-muted">{heading}</p>
          <h1 className="mt-1 font-display text-5xl sm:text-6xl">{t.results.title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Confidence level={results.confidence} />
          {!isShared && (
            <Link href={r.start} className="btn btn-ghost btn-sm">
              + {t.results.addMore}
            </Link>
          )}
        </div>
      </div>

      {/* The result comes first; what it can and cannot say is one line here and in full at the end. */}
      <a href="#limits" className="mt-3 inline-block text-sm text-muted underline-offset-2 hover:underline">{t.results.explorationShort}</a>

      {isShared && (
        <div className="card-sm mt-6 flex flex-wrap items-center justify-between gap-3 bg-accent-soft p-4">
          <p className="text-sm font-semibold">{t.share.banner(new Date((shared as Snapshot).at).toLocaleDateString(intl, { dateStyle: 'medium' }))}</p>
          <Link href={r.start} className="btn btn-primary btn-sm">
            {t.share.own}
          </Link>
        </div>
      )}

      {filterable && (
        <ValueFilter active={activeValues} onChange={setValueFilter} hidden={results.fields.length - view.fields.length} empty={activeValues.length > 0 && !kept.length} />
      )}

      {unlocked ? <TopMatch m={first} stat={stats[first.id]} grades={grades} sameTier={view.fields.filter((m) => m.tier === 1).length - 1} /> : <LockedTop shared={isShared} score={first.score} />}

      {/* Notes on how the answers were given: right after the first place, short. */}
      <QualityNotes results={results} />

      {/* Before paying, the free fields come first: the offer follows what the result already shows. */}
      {unlocked ? (
        <>
          {programmesBlock}
          {nextFields}
        </>
      ) : (
        <>
          {nextFields}
          {selling && <ReportOffer />}
          {programmesBlock}
        </>
      )}

      {/* The optional AI reading of one's history: a further step after the ranking, not a wall before it. */}
      {unlocked && !isShared && (
        <div className="mt-10">
          <ContentAnalysisPanel token={paid ? state.unlock!.token : null} comparison={calculated?.comparison} programmes={calculated?.programmes && { ...calculated.programmes, prefs, unlocked }} />
        </div>
      )}

      {results.hidden.length > 0 && (
        <section className="card relative mt-16 overflow-hidden bg-surface-2 p-6 sm:p-9">
          <Sparkle className="float-slow absolute right-6 top-6" size={46} color="var(--violet)" />
          <h2 className="font-display text-4xl">🔮 {t.results.hiddenTitle}</h2>
          <p className="mt-2 max-w-2xl text-muted">{t.results.hiddenSub}</p>
          <div className="mt-7 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {results.hidden.map((m) => {
              const f = FIELD_BY_ID[m.id]
              const why = m.reasons.filter((x) => x.k !== 'hidden').slice(0, 2)
              return (
                <Link key={m.id} href={r.field(m.id)} className="card-sm card-pop border-dashed p-5">
                  <div className="text-xs font-bold uppercase tracking-wider text-muted">{groupLabel(f.group, locale)}</div>
                  <div className="mt-1 hyphens-auto break-words font-display text-xl">{fieldName(m.id, locale)}</div>
                  <div className="mt-1 text-xs font-bold text-accent">{t.results.matchPct(m.score)}</div>
                  <p className="mt-2 text-sm text-muted">{why.map((x) => reasonText(x, k)).join(' ') || fieldBlurb(m.id, locale)}</p>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {!isShared && (
        <div className="mt-16">
          <ShareCard results={results} prefs={prefs} token={paid ? state.unlock!.token : undefined} />
          {USAGE_STATS && (questionnaireProgress(state.answers).done > 0 || grades) &&
            <ContributeCase answers={state.answers} results={results} visible={view} filters={activeValues} />}
          {/* Only asked with imported data: it decides how searches and videos about one's own studies count. */}
          {Object.values(state.summaries).some(Boolean) && (
            <div className="card-sm mt-4 grid gap-2 p-4 sm:grid-cols-[1fr_1.2fr] sm:items-center">
              <div>
                <div className="font-bold">{t.prefs.studying}</div>
                <div className="text-xs text-muted">{t.prefs.studyingHint}</div>
              </div>
              <StudyingControl />
            </div>
          )}
          <StudyInfoNote summaries={summaries} />
        </div>
      )}

      <section className="mt-16 grid gap-6 lg:grid-cols-2">
        <div className="card p-6 sm:p-8">
          <h2 className="font-display text-3xl">{t.results.riasecTitle}</h2>
          <p className="mt-1 text-sm text-muted">
            {t.results.riasecSub(results.riasec.from.map((x) => (x === 'questionnaire' ? t.results.from.questionnaire : t.results.from.footprint)).join(t.results.from.and) || t.results.from.footprint)}
          </p>
          <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
            <Hexagon profile={results.riasec.profile} label={t.misc.profileLabel} />
            <ul className="grid gap-2 text-sm">
              {RIASEC_KEYS.map((key, i) => {
                const lab = riasecLabel(key, locale)
                // The strongest areas, not a three-letter code: codes from different sources rarely agree (Eggerth et al., 2005).
                const on = results.riasec.from.length > 0 && results.riasec.profile[i] >= Math.max(...results.riasec.profile) - 0.1
                return (
                  <li key={key} className={on ? '' : 'text-muted'}>
                    <span className={`mr-2 inline-flex h-6 w-6 items-center justify-center rounded-md border-2 text-xs font-extrabold ${on ? 'border-line bg-accent text-accent-ink' : 'border-soft-line'}`}>{key}</span>
                    <span className="font-semibold">{lab.name}</span> <span className="text-muted">· {Math.round(results.riasec.profile[i] * 100)}</span>
                    {on && <div className="ml-8 text-xs text-muted">{lab.short}</div>}
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
        <BasicInterests results={results} />
      </section>

      {!isShared && <GradesNote grades={grades} />}

      {results.insights.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display text-4xl">{t.results.insightsTitle}</h2>
          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {results.insights.map((ins, i) => {
              const x = insightText(ins, k)
              return (
                <div key={ins.id} className="card on-color p-6" style={{ background: CARD_COLORS[(i + 2) % CARD_COLORS.length], transform: `rotate(${[-0.8, 0.6, -0.4, 0.9, -0.6, 0.4][i % 6]}deg)` }}>
                  <div className="text-xs font-bold uppercase tracking-wider text-muted">{x.title}</div>
                  <div className="mt-1 font-display text-4xl">{x.value}</div>
                  <p className="mt-2 text-sm text-muted">{x.detail}</p>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {results.timeline.length >= 2 && (
        <section className="card mt-16 p-6 sm:p-8">
          <h2 className="font-display text-3xl">{t.results.timelineTitle}</h2>
          <p className="mt-1 text-sm text-muted">{t.results.timelineSub}</p>
          <ol className="mt-6 grid gap-5">
            {results.timeline.map((y) => (
              <li key={y.year} className="grid grid-cols-[4rem_1fr] items-center gap-3">
                <span className="font-display text-xl">{y.year}</span>
                <div className="flex flex-wrap gap-2">
                  {y.fields.map((f, i) => (
                    <span key={f.id} className="chip">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-extrabold text-accent-ink" title={t.results.yearRank(i + 1)}>
                        {i + 1}
                      </span>
                      {f.id === results.fields[0].id && !unlocked ? (
                        <>🔒 {t.results.lockedChip}</>
                      ) : (
                        <>
                          {fieldName(f.id, locale)}
                        </>
                      )}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ol>
          {studying && !isShared && (
            <p className="mt-5 text-xs text-muted">ℹ {t.results.timelineStudying(fieldName(studying.field, locale), studying.since)}</p>
          )}
        </section>
      )}

      {summaries.some((s) => s.source !== 'questionnaire') && <SourceInsights summaries={summaries} unlocked={unlocked} studying={studying} />}

      <Limits results={results} />

      <section className="mt-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-soft-line p-4" aria-label={t.work.title}>
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h2 className="text-sm font-bold">{t.work.title}</h2>
            <span className="text-xs text-muted">{t.work.free}</span>
          </div>
          <p className="mt-1 text-xs text-muted">{isShared ? t.work.shared : t.work.ctaText}</p>
        </div>
        <Link href={r.work} className="btn btn-ghost btn-sm">{t.work.cta}</Link>
      </section>
      {selling && <StickyUnlock />}
    </div>
  )
}

/** What the result can say: notes on how the questionnaire was answered, and its limits. */
function QualityNotes({ results }: { results: Results }) {
  const { t, r, locale } = useSite()
  const q = results.quality
  const tq = t.results.quality
  const notes = [
    q && !q.questionnaireLed && tq.explore,
    q?.flat && tq.flat,
    q?.topTie && !q.flat && tq.topTie,
  ].filter(Boolean) as string[]
  if (!q?.careless && !notes.length) return null
  return (
    <div className="mt-6 grid gap-3">
      {/* Careless answering: a notice and the way back to the questions, not a quietly lowered confidence. */}
      {q?.careless && (
        <div className="card-sm flex flex-wrap items-center justify-between gap-3 border-l-8 p-4 text-sm" style={{ borderLeftColor: 'var(--orange)' }}>
          <p className="max-w-3xl">{tq.careless}</p>
          <Link href={`${r.start}#${r.anchors.questionnaire}`} className="btn btn-ghost btn-sm">{fitText(locale).review}</Link>
        </div>
      )}
      {notes.map((n) => (
        <p key={n} className="card-sm border-l-8 p-4 text-sm" style={{ borderLeftColor: 'var(--yellow)' }}>
          {n}
        </p>
      ))}
    </div>
  )
}

/** What the questionnaire can and cannot say, and the procedure's version: at the end of the page. */
function Limits({ results }: { results: Results }) {
  const { t, r, locale } = useSite()
  const professional = professionalText(locale)
  const tq = t.results.quality
  return (
    <div id="limits" className="mt-16 grid scroll-mt-24 gap-2">
      <p className="text-sm text-muted">{t.results.explorationNotice}</p>
      <p className="text-sm text-muted">
        {professional.notice} {tq.limits} {fitText(locale).nextSteps}{' '}
        <Link href={r.professional} className="font-semibold text-accent underline">{professional.link}</Link>
        {tq.counselling && (
          <>
            {' '}
            <a href={tq.counselling.href} target="_blank" rel="noopener" className="font-semibold text-accent underline">
              {tq.counselling.label} ↗
            </a>
          </>
        )}
      </p>
      {results.method && <p className="break-words text-xs text-muted">{results.method.scoring} · {results.method.locale ?? locale}</p>}
    </div>
  )
}

/**
 * On a phone the purchase box is far down. Once place 1 has scrolled away and the box is not
 * in view, a slim bar leads to it. It only links to the box; the purchase happens there.
 */
function StickyUnlock() {
  const { t, r, site, locale } = useSite()
  const config = useConfig(site)
  const [show, setShow] = useState(false)
  useEffect(() => {
    // A scroll check, not an IntersectionObserver: a fast flick from below place 1 to above it
    // never makes it intersect, and the observer would not report the change.
    let frame = 0
    const check = () => {
      frame = 0
      const top = document.querySelector('[data-locked-top]')
      const box = document.getElementById(r.anchors.unlock)?.getBoundingClientRect()
      const past = !!top && top.getBoundingClientRect().bottom < 0
      const boxVisible = !!box && box.top < window.innerHeight && box.bottom > 0
      setShow(past && !boxVisible)
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(check) }
    check()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      cancelAnimationFrame(frame)
    }
  }, [r.anchors.unlock])
  if (!show || !config || config.payments === 'off' || SALES_PAUSED[site]) return null
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t-2 border-line bg-bg/95 px-4 py-3 backdrop-blur lg:hidden">
      <a href={`#${r.anchors.unlock}`} className="btn btn-primary w-full whitespace-normal text-center">
        🔒 {t.results.stickyCta} · <Price site={site} />
      </a>
      <p className="mt-1 text-center text-xs text-muted">{withdrawalText(locale).guarantee}</p>
    </div>
  )
}

function Confidence({ level }: { level: Results['confidence'] }) {
  const { t } = useSite()
  const color = { low: 'var(--orange)', medium: 'var(--yellow)', high: 'var(--lime)' }[level]
  return (
    <span className="on-color chip" style={{ background: color }} title={t.results.confidenceTip}>
      ● {t.results.confidence[level]}
    </span>
  )
}

function Components({ m }: { m: FieldMatch }) {
  const { t } = useSite()
  return (
    <ul className="grid gap-2">
      {(Object.entries(m.components) as Array<[keyof typeof t.results.components, number]>).map(([key, v]) => (
        <li key={key} className="grid grid-cols-[9.5rem_1fr_2rem] items-center gap-2 text-xs">
          <span className="text-muted">{t.results.components[key]}</span>
          <div className="bar h-2.5">
            <span className="bg-accent" style={{ width: `${Math.round((v ?? 0) * 100)}%` }} />
          </div>
          <span className="text-right font-bold">{Math.round((v ?? 0) * 100)}</span>
        </li>
      ))}
    </ul>
  )
}

/** A few examples from the data, small and folded away: the bar above tells the story. */
function Evidence({ m, n }: { m: FieldMatch; n: number }) {
  const { t } = useSite()
  if (!m.evidence.length) return null
  return (
    <details className="text-xs">
      <summary className="cursor-pointer font-bold text-muted">{t.results.examples(Math.min(n, m.evidence.length))}</summary>
      <ul className="mt-2 grid gap-1">
        {m.evidence.slice(0, n).map((e) => (
          <li key={e.label} className="break-words" title={t.sourceNames[e.source] ?? e.source}>
            <span className="text-muted">{t.results.kinds[e.kind] ?? e.kind}:</span> {e.label}
            {e.interpretation && <p className="mt-1 text-muted">{e.interpretationFromChannel ? t.contentAi.channelEvidence : t.contentAi.evidence}: {e.interpretation}</p>}
          </li>
        ))}
      </ul>
    </details>
  )
}

function TopMatch({ m, stat, grades, sameTier }: { m: FieldMatch; stat?: FieldStat; grades?: Grades; sameTier: number }) {
  const k = useSite()
  const { t, r, locale, intl } = k
  const f = FIELD_BY_ID[m.id]
  const name = fieldName(m.id, locale)
  return (
    <section className="card pop-in relative mt-9 overflow-hidden">
      <div className="on-color relative flex flex-wrap items-center gap-4 border-b-2 border-line bg-yellow px-6 py-4 sm:px-10">
        <span className="sticker" style={{ background: 'var(--surface)', color: 'var(--ink)' }}>🏆 {t.results.best}</span>
        <span className="text-sm font-bold">{groupLabel(f.group, locale)}</span>
        <Burst className="spin-slow absolute -right-8 -top-8 hidden sm:block" size={110} color="var(--pink)" />
      </div>
      <div className="grid gap-10 p-6 sm:p-10 lg:grid-cols-[1fr_20rem]">
        <div>
          <h2 className="hyphens-auto break-words font-display text-5xl sm:text-6xl">{name}</h2>
          <p className="mt-4 max-w-2xl text-lg text-muted">{fieldBlurb(m.id, locale)}</p>
          <ul className="mt-6 grid gap-2.5">
            {m.reasons.map((x) => (
              <li key={x.k} className="flex gap-3">
                <span className="on-color flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-line bg-lime text-xs" aria-hidden="true">
                  {x.k === 'studying' ? 'i' : '✓'}
                </span>
                {reasonText(x, k)}
              </li>
            ))}
          </ul>
          {m.tier === 1 && sameTier > 0 && <p className="mt-4 text-sm text-muted">{fitText(locale).sameTier(sameTier)}</p>}
          <Feasibility m={m} grades={grades} />
          <div className="mt-6 grid gap-4">
            <Contributions m={m} />
            <Evidence m={m} n={8} />
          </div>
        </div>
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-4">
            <ScoreRing value={m.score} />
            <div className="text-sm text-muted">{t.results.relative(FIELDS.length)}</div>
          </div>
          <Components m={m} />
          <div className="text-sm">
            <div className="font-bold">{t.results.leadsTo}</div>
            <div className="text-muted">{fieldCareers(m.id, locale).slice(0, 4).join(' · ')}</div>
          </div>
          <Earnings stat={stat} />
          <Link href={r.field(m.id)} className="btn btn-ghost btn-sm max-w-full self-start">
            {t.results.more}
          </Link>
        </div>
      </div>
    </section>
  )
}

/** Share or keep the result: everything lives in the link, nothing on a server. */
function ShareCard({ results, prefs, token }: { results: Results; prefs: Preferences; token?: string }) {
  const { t, conf, locale } = useSite()
  const s = t.share
  const [copied, setCopied] = useState(false)
  const [canShare, setCanShare] = useState(false)
  const [emailOpen, setEmailOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [emailState, setEmailState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const lang = locale.startsWith('fr') ? 'fr' : locale.startsWith('it') ? 'it' : locale.startsWith('de') ? 'de' : 'en'
  const emailText = {
    en: { label: 'Your email address', send: 'Send to me', sending: 'Sending…', sent: 'The result link is on its way.', error: 'Could not send the email. Please try again.', privacy: 'Your address and result link go to Infomaniak only to deliver this email.', close: 'Cancel' },
    de: { label: 'Deine E-Mail-Adresse', send: 'An mich senden', sending: 'Wird gesendet…', sent: 'Der Ergebnislink ist unterwegs.', error: 'Die E-Mail konnte nicht gesendet werden. Bitte nochmals versuchen.', privacy: 'Deine Adresse und der Ergebnislink gehen nur zum Versand an Infomaniak.', close: 'Abbrechen' },
    fr: { label: 'Ton adresse e-mail', send: 'M’envoyer le lien', sending: 'Envoi…', sent: 'Le lien vers ton résultat est en route.', error: 'L’e-mail n’a pas pu être envoyé. Réessaie.', privacy: 'Ton adresse et le lien sont transmis à Infomaniak uniquement pour envoyer cet e-mail.', close: 'Annuler' },
    it: { label: 'Il tuo indirizzo e-mail', send: 'Inviamelo', sending: 'Invio…', sent: 'Il link al risultato è in arrivo.', error: 'Non è stato possibile inviare l’e-mail. Riprova.', privacy: 'Il tuo indirizzo e il link vengono trasmessi a Infomaniak solo per inviare questa e-mail.', close: 'Annulla' },
  }[lang]
  const url = useMemo(() => `${window.location.origin}${window.location.pathname}#s=${encodeSnapshot(results, prefs, token)}`, [results, prefs, token])
  useEffect(() => setCanShare(typeof navigator.share === 'function'), [])

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      window.prompt(s.copyFallback, url)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  async function emailResult(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setEmailState('sending')
    try {
      const response = await fetch(withBase('/api/share/email'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, url, lang }),
      })
      if (!response.ok) throw new Error('Email delivery failed')
      setEmailState('sent')
    } catch {
      setEmailState('error')
    }
  }

  return (
    <section className="card on-color mt-6 overflow-hidden bg-lime p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 max-w-xl">
          <h2 className="font-display text-xl sm:text-2xl">{s.title}</h2>
          <p className="mt-1 text-sm">{s.sub}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={copy} className="btn btn-primary">
            {copied ? s.copied : s.copy}
          </button>
          {canShare && (
            <button type="button" onClick={() => navigator.share({ title: s.mailSubject(conf.name), url }).catch(() => {})} className="btn btn-ghost">
              {s.share}
            </button>
          )}
          <button type="button" onClick={() => { setEmailOpen((open) => !open); setEmailState('idle') }} className="btn btn-ghost">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-[1.1em] shrink-0" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m4 7 8 5.5L20 7" />
            </svg>
            {s.mail.replace(/^✉\s*/, '')}
          </button>
        </div>
      </div>
      {emailOpen && (
        <form onSubmit={emailResult} className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
          <label className="sr-only" htmlFor="share-email">{emailText.label}</label>
          <input id="share-email" type="email" required maxLength={254} autoComplete="email" value={email} onChange={(event) => { setEmail(event.target.value); setEmailState('idle') }} placeholder={emailText.label} className="input min-w-0 bg-surface text-ink" />
          <div className="flex gap-2">
            <button type="submit" disabled={emailState === 'sending' || emailState === 'sent'} className="btn btn-primary">
              {emailState === 'sending' ? emailText.sending : emailText.send}
            </button>
            <button type="button" onClick={() => { setEmailOpen(false); setEmailState('idle') }} className="btn btn-ghost">{emailText.close}</button>
          </div>
          <p className="text-xs opacity-75 sm:col-span-2">{emailText.privacy}</p>
          {emailState === 'sent' && <p role="status" className="text-sm font-semibold sm:col-span-2">{emailText.sent}</p>}
          {emailState === 'error' && <p role="alert" className="text-sm font-semibold sm:col-span-2">{emailText.error}</p>}
        </form>
      )}
    </section>
  )
}

/** Each source on its own; part of the full report. */
/** What was left out as degree research, and whether stored data predates the current reader. */
function StudyInfoNote({ summaries }: { summaries: SourceSummary[] }) {
  const { t, r, locale, intl } = useSite()
  const s = t.studyInfo
  const data = summaries.filter((x) => x.source !== 'questionnaire')
  // Only the sources read with an older version are named; a fresh upload clears its own name.
  const stale = data.filter((x) => (x.v ?? 0) < SUMMARY_VERSION)
  let n = 0
  const fields = new Map<string, number>()
  const ex: string[] = []
  for (const x of data) {
    if (!x.studyInfo) continue
    n += x.studyInfo.n
    for (const [id, c] of Object.entries(x.studyInfo.fields)) fields.set(id, (fields.get(id) ?? 0) + c)
    for (const e of x.studyInfo.ex) if (ex.length < 6 && !ex.includes(e)) ex.push(e)
  }
  if (!n && !stale.length) return null
  const top = [...fields]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, c]) => `${fieldName(id, locale)} (${fmtNumber(c, intl)})`)
    .join(', ')
  return (
    <div className="card-sm mt-4 grid gap-3 p-4 text-sm">
      {stale.length > 0 && (
        <div className="on-color flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-line bg-yellow px-3 py-2">
          <p className="max-w-2xl font-semibold">⚠ {s.stale(stale.map((x) => t.sourceNames[x.source] ?? x.label).join(', '))}</p>
          <Link href={`${r.start}#${r.anchors.sources}`} className="btn btn-primary btn-sm">
            {s.staleCta}
          </Link>
        </div>
      )}
      {/* Folded: a side note, not part of the result. */}
      {n > 0 && (
        <details>
          <summary className="cursor-pointer font-bold">🎓 {s.title(fmtNumber(n, intl))}</summary>
          <p className="mt-2 max-w-3xl text-muted">{s.text(top)}</p>
          {ex.length > 0 && (
            <>
              <div className="mt-2 text-xs font-bold text-muted">{s.examples}</div>
              <ul className="mt-1 grid gap-0.5 text-xs">
                {ex.map((e) => (
                  <li key={e} className="break-words">
                    {e}
                  </li>
                ))}
              </ul>
            </>
          )}
        </details>
      )}
    </div>
  )
}

function SourceInsights({ summaries, unlocked, studying }: { summaries: SourceSummary[]; unlocked: boolean; studying?: Preferences['studying'] }) {
  const k = useSite()
  const { t, r, locale, intl } = k
  const s = t.sourceInsights
  const list = summaries.filter((x) => x.source !== 'questionnaire').sort((a, b) => b.dataPoints - a.dataPoints)
  const profiles = new Map(list.map((x) => [x.source, sourceProfile(x, studying)]))
  return (
    <section className="mt-16">
      <h2 className="font-display text-4xl sm:text-5xl">{s.title}</h2>
      <p className="mt-2 max-w-2xl text-muted">{s.sub}</p>
      <div className="relative mt-6">
        <div className={`grid gap-5 md:grid-cols-2 ${unlocked ? '' : 'pointer-events-none select-none blur-[6px]'}`} aria-hidden={!unlocked}>
          {list.map((x, i) => {
            const p = profiles.get(x.source)!
            const span = x.span ? `${x.span.from.slice(0, 4)}–${x.span.to.slice(0, 4)}` : undefined
            return (
              <article key={x.source} className="card overflow-hidden">
                <div className="on-color border-b-2 border-line px-5 py-3" style={{ background: CARD_COLORS[i % CARD_COLORS.length] }}>
                  <h3 className="font-display text-xl">{t.sourceNames[x.source] ?? x.label}</h3>
                  <div className="text-xs font-semibold">{s.points(fmtNumber(x.dataPoints, intl), span)}</div>
                </div>
                <div className="grid gap-4 p-5 text-sm">
                  {p.fields.length ? (
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-muted">{s.fields}</div>
                      <ul className="mt-2 grid gap-2.5">
                        {p.fields.map((f) => (
                          <li key={f.id}>
                            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                              <span className="font-semibold">
                                {fieldName(f.id, locale)}
                              </span>
                              <span className="text-xs text-muted">{s.share(Math.round(f.share * 100))}</span>
                            </div>
                            {f.examples.length > 0 && (
                              <div className="mt-0.5 text-xs">
                                <span className="text-muted">{s.examples}: </span>
                                {f.examples.map((e) => `${t.results.kinds[e.kind] ?? e.kind} ${e.label}`).join(' · ')}
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <p className="text-muted">{s.nothing}</p>
                  )}
                  {p.terms.length > 0 && (
                    <p>
                      <span className="text-muted">{s.topics}: </span>
                      {p.terms.join(' · ')}
                    </p>
                  )}
                  {x.platform && (
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-muted">{s.platform(fmtNumber(x.platform.n, intl))}</div>
                      <ul className="mt-2 grid gap-1">
                        {Object.entries(x.platform.topics)
                          .slice(0, 6)
                          .map(([g, share]) => (
                            <li key={g} className="flex items-center gap-2 text-xs">
                              <span className="w-28 shrink-0 truncate font-semibold">{s.ytGroups[g] ?? g}</span>
                              <span className="bar h-2 flex-1">
                                <span className="bg-accent" style={{ width: `${Math.round(share * 100)}%` }} />
                              </span>
                              <span className="w-9 shrink-0 text-right text-muted">{Math.round(share * 100)} %</span>
                            </li>
                          ))}
                      </ul>
                      <p className="mt-1.5 text-xs text-muted">{s.platformNote}</p>
                    </div>
                  )}
                  <div className="grid gap-1 text-xs text-muted">
                    {p.learning !== undefined && <span>📚 {s.learning(Math.round(p.learning * 100))}</span>}
                    {p.peakHour !== undefined && <span>🕘 {s.hours(p.peakHour, (p.peakHour + 3) % 24)}</span>}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
        {!unlocked && (
          <div className="absolute inset-0 flex items-center justify-center p-6">
            <div className="card max-w-md p-6 text-center">
              <div className="text-4xl" aria-hidden="true">🔒</div>
              <p className="mt-3 font-semibold">{s.locked}</p>
              {/* A teaser with real counts, nothing of the content. */}
              <ul className="mt-4 grid gap-1 text-left text-sm">
                {list.map((x) => {
                  const p = profiles.get(x.source)!
                  return (
                    <li key={x.source} className="flex justify-between gap-3">
                      <span className="font-semibold">{t.sourceNames[x.source] ?? x.label}</span>
                      <span className="text-muted">{s.teaser(p.fields.length, p.terms.length)}</span>
                    </li>
                  )
                })}
              </ul>
              <a href={`#${r.anchors.unlock}`} className="btn btn-primary mt-5">
                {t.results.lockedCta}
              </a>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

/** Place 1 before the report is unlocked: the card's shape, nothing of its content. */
/** Place 1 behind the purchase. Its match is shown, so it is clear there is a strong fit to unlock. */
function LockedTop({ shared = false, score }: { shared?: boolean; score: number }) {
  const { t, r } = useSite()
  const bar = (w: string) => <span className="block h-3 rounded-full bg-surface-2" style={{ width: w }} />
  return (
    <section data-locked-top className="card pop-in relative mt-9 overflow-hidden">
      <div className="on-color relative flex flex-wrap items-center gap-4 border-b-2 border-line bg-yellow px-6 py-4 sm:px-10">
        <span className="sticker" style={{ background: 'var(--surface)', color: 'var(--ink)' }}>🏆 {t.results.best}</span>
        <span className="rounded-full border-2 border-line bg-surface px-3 py-1 font-display text-lg text-ink">{t.results.matchPct(score)}</span>
        <Burst className="spin-slow absolute -right-8 -top-8 hidden sm:block" size={110} color="var(--pink)" />
      </div>
      <div className="relative">
        <div className="grid select-none gap-10 p-6 blur-[6px] sm:p-10 lg:grid-cols-[1fr_20rem]" aria-hidden="true">
          <div>
            <div className="text-6xl">🎓</div>
            <div className="mt-4 h-14 w-4/5 rounded-2xl bg-accent-soft" />
            <div className="mt-5 grid gap-2.5">
              {bar('92%')}
              {bar('85%')}
              {bar('60%')}
            </div>
            <div className="mt-7 grid gap-3">
              {bar('70%')}
              {bar('64%')}
              {bar('76%')}
            </div>
          </div>
          <div className="flex flex-col gap-4">
            <div className="h-24 w-24 rounded-full border-[6px] border-accent bg-lime" />
            {bar('100%')}
            {bar('90%')}
            {bar('80%')}
          </div>
        </div>
        <div className="absolute inset-0 flex items-center justify-center p-6">
          <div className="card max-w-md p-6 text-center sm:p-8">
            <div className="text-4xl" aria-hidden="true">🔒</div>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl">{t.results.lockedTitle}</h2>
            <p className="mt-2 text-muted">{shared ? t.share.lockedText : t.results.lockedText}</p>
            {shared ? (
              <Link href={r.start} className="btn btn-primary mt-5">
                {t.share.own}
              </Link>
            ) : (
              <a href={`#${r.anchors.unlock}`} className="btn btn-primary mt-5">
                {t.results.lockedCta}
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

function FieldCard({ m, rank, stat, color, grades }: { m: FieldMatch; rank: number; stat?: FieldStat; color: string; grades?: Grades }) {
  const k = useSite()
  const { t, r, locale, intl } = k
  const f = FIELD_BY_ID[m.id]
  const [open, setOpen] = useState(false)
  return (
    <article className="card card-pop flex flex-col overflow-hidden">
      <div className="on-color flex items-center justify-between border-b-2 border-line px-5 py-2.5" style={{ background: color }}>
        {/* A group of similar fit, not an exact place; older shared results have only the place. */}
        <span className="font-display text-xl">{m.tier ? fitText(locale).tier(m.tier) : `#${rank}`}</span>
        <span className="rounded-full border-2 border-line bg-surface px-2.5 py-0.5 text-sm font-extrabold text-ink">{t.results.matchPct(m.score)}</span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-muted">{groupLabel(f.group, locale)}</div>
            <h3 className="hyphens-auto break-words font-display text-2xl leading-tight">
              <Link href={r.field(m.id)} className="hover:text-accent">
                {fieldName(m.id, locale)}
              </Link>
            </h3>
          </div>
        </div>
        <p className="mt-3 text-sm text-muted">{m.reasons[0] ? reasonText(m.reasons[0], k) : fieldBlurb(m.id, locale)}</p>
        <div className="mt-4">
          <Contributions m={m} />
        </div>
        <button type="button" onClick={() => setOpen(!open)} className="mt-4 self-start text-sm font-bold text-accent" aria-expanded={open}>
          {open ? t.results.less : t.results.why}
        </button>
        {open && (
          <div className="mt-3 grid gap-3 border-t-2 border-soft-line pt-3">
            <Components m={m} />
            <Feasibility m={m} grades={grades} />
            <Evidence m={m} n={5} />
            {m.reasons.slice(1).map((x) => (
              <p key={x.k} className="text-xs text-muted">
                {reasonText(x, k)}
              </p>
            ))}
            {m.terms.length > 0 && (
              <p className="text-xs text-muted">
                {t.results.topics}: {m.terms.slice(0, 6).join(', ')}
              </p>
            )}
            <Earnings stat={stat} compact />
          </div>
        )}
      </div>
    </article>
  )
}

function ScoreRing({ value }: { value: number }) {
  const rad = 34
  const c = 2 * Math.PI * rad
  return (
    <svg width={92} height={92} viewBox="0 0 92 92" role="img" aria-label={`${value} / 100`}>
      <circle cx={46} cy={46} r={rad + 7} fill="var(--lime)" stroke="var(--line)" strokeWidth={2.5} />
      <circle cx={46} cy={46} r={rad - 1} fill="var(--surface)" stroke="var(--line)" strokeWidth={2} />
      <circle cx={46} cy={46} r={rad + 3} fill="none" stroke="var(--accent)" strokeWidth={6} strokeLinecap="round" strokeDasharray={`${(c * value) / 100} ${c * 2}`} transform="rotate(-90 46 46)" />
      <text x={46} y={47} textAnchor="middle" dominantBaseline="central" fontSize={24} fontWeight={800} fill="var(--ink)">
        {value}
        <tspan fontSize={13}>%</tspan>
      </text>
    </svg>
  )
}

/** What the maths grade means for a maths-heavy field: shown beside the fit, never part of it. */
function Feasibility({ m, grades }: { m: FieldMatch; grades?: Grades }) {
  const { locale } = useSite()
  const math = feasibility(FIELD_BY_ID[m.id], grades).math
  if (!math) return null
  const f = fitText(locale)
  return (
    <p className="mt-4 rounded-xl border-2 border-soft-line p-3 text-sm">
      <span className="font-bold">{f.feasibility}: </span>
      {f.math[math]}
    </p>
  )
}

/** The maths grade as entered, and why it stands apart from the ranking. */
function GradesNote({ grades }: { grades?: Grades }) {
  const { r, locale, intl } = useSite()
  const f = fitText(locale)
  return (
    <section className="card-sm mt-6 p-4 text-sm sm:p-5">
      <h2 className="font-bold">{f.gradesCard}</h2>
      {grades ? (
        <p className="mt-1">{f.bands[grades.math]} ({bandText(grades.math, grades.scale, intl)}, {f.scales[grades.scale]})</p>
      ) : (
        <p className="mt-1 text-muted">
          {f.gradesMissing}{' '}
          <Link href={`${r.start}#${r.anchors.questionnaire}`} className="font-semibold text-accent underline">→</Link>
        </p>
      )}
      <p className="mt-2 text-xs text-muted">{f.gradesWhy}</p>
    </section>
  )
}

/** The profile in its own words: the activities and subjects liked most and least, not a three-letter code. */
function BasicInterests({ results }: { results: Results }) {
  const { t, r, locale } = useSite()
  const f = fitText(locale)
  if (!results.basic) {
    return (
      <div className="card p-6 sm:p-8">
        <h2 className="font-display text-3xl">{f.basicTitle}</h2>
        <p className="mt-3 text-muted">
          <Link href={`${r.start}#${r.anchors.questionnaire}`} className="font-bold text-accent underline">{t.results.addIt}</Link>
        </p>
      </div>
    )
  }
  const entries: Array<{ key: string; label: string; value: number }> = [
    ...Object.entries(results.basic).map(([k, v]) => ({ key: k, label: basicLabel(k as (typeof BASIC_KEYS)[number], locale), value: v! })),
    ...Object.entries(results.subjects ?? {}).map(([k, v]) => ({ key: `s:${k}`, label: subjectLabel(k as SubjectKey, locale), value: v! })),
  ].sort((a, b) => b.value - a.value)
  const row = (e: (typeof entries)[number]) => (
    <li key={e.key}>
      <div className="flex justify-between text-sm">
        <span className="font-bold">{e.label}</span>
        <span className="text-muted">{Math.round(e.value * 100)}</span>
      </div>
      <div className="bar mt-1.5" aria-hidden="true">
        <span className="bg-accent" style={{ width: `${Math.round(e.value * 100)}%` }} />
      </div>
    </li>
  )
  return (
    <div className="card p-6 sm:p-8">
      <h2 className="font-display text-3xl">{f.basicTitle}</h2>
      <div className="mt-4 text-xs font-bold uppercase tracking-wider text-muted">{f.basicTop}</div>
      <ul className="mt-3 grid gap-4">{entries.slice(0, 5).map(row)}</ul>
      <div className="mt-6 text-xs font-bold uppercase tracking-wider text-muted">{f.basicLow}</div>
      <ul className="mt-3 grid gap-4">{entries.slice(-3).reverse().map(row)}</ul>
    </div>
  )
}

/** Values as a filter the person sets themselves. */
function ValueFilter({ active, onChange, hidden, empty }: { active: ValueKey[]; onChange: (keys: ValueKey[]) => void; hidden: number; empty: boolean }) {
  const { locale } = useSite()
  const f = fitText(locale)
  const toggle = (key: ValueKey) => onChange(active.includes(key) ? active.filter((x) => x !== key) : [...active, key])
  // Folded to one line until used: it filters the list below, so it stays above it without pushing the result down.
  return (
    <details open={active.length > 0 || undefined} className="card-sm group mt-6 p-4 sm:p-5">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-bold [&::-webkit-details-marker]:hidden">
        <h2>{f.filterTitle}{active.length > 0 && <span className="ml-2 text-xs font-semibold text-muted">({active.length})</span>}</h2>
        <span aria-hidden="true" className="text-lg transition-transform group-open:rotate-180">▾</span>
      </summary>
      <p className="mt-2 text-xs text-muted">{f.filterHint}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {VALUE_KEYS.map((key) => {
          const on = active.includes(key)
          return (
            <button key={key} type="button" aria-pressed={on} onClick={() => toggle(key)}
              className={`rounded-full border-2 px-3 py-1 text-sm font-semibold transition ${on ? 'on-color border-line bg-yellow' : 'border-soft-line hover:border-line'}`}>
              {valueLabel(key, locale)}
            </button>
          )
        })}
      </div>
      {(empty || hidden > 0) && <p className="mt-2 text-xs text-muted">{empty ? f.filterEmpty : f.filterHidden(hidden)}</p>}
    </details>
  )
}
