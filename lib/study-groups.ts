import { ASSESSMENT_VERSION } from './engine/assessment-version.ts'
import { BASIC_KEYS } from './taxonomy/basic-interests.ts'
import { FIELDS, FIELD_BY_ID, SUBJECT_KEYS } from './taxonomy/fields.ts'
import type { SiteId } from './site/config.ts'

export const STUDY_VERSION = [ASSESSMENT_VERSION.interests, ASSESSMENT_VERSION.scoring, 'weights-v1'].join('/')
export const STUDY_SITES: SiteId[] = ['ch', 'de', 'at', 'global']
export const WEIGHTS = ['activities2', 'subjects2'] as const
export type Weight = typeof WEIGHTS[number]
export const ANSWER_BANDS = ['0–14', '15–29', '30–44', '45–59', '60', '61'] as const
export const TIME_BANDS = ['<1', '1–<3', '3–<5', '5–<10', '10–<20', '20+'] as const
export const BLOCK = 5
const field = (s: string) => Object.hasOwn(FIELD_BY_ID, s)
const oneOf = (s: string, values: readonly string[]) => values.includes(s)
const cell = (...parts: string[]) => parts.join('|')
export const studyAxes = Object.fromEntries(FIELDS.map(f => [
  f.id, {
    activity: BASIC_KEYS.reduce((best, k) => f.basic[k] > f.basic[best] ? k : best),
    subject: SUBJECT_KEYS.reduce((best, k) => f.subjectLevel[k] > f.subjectLevel[best] ? k : best),
  },
]))

/** Each request represents one type of group count. No free text or vector of answers. */
export function studyCells(event: unknown): string[] | null {
  if (!Array.isArray(event) || !event.every(x => typeof x === 'string' && x.length <= 64)) return null
  const [kind, a, b, c, d] = event as string[]
  switch (kind) {
    // Renamed from 'visit' when only segments with an answer change began to count: old browsers are refused.
    case 'answering':
      return event.length === 3 && oneOf(a, ANSWER_BANDS) && oneOf(b, TIME_BANDS) ? [cell(kind,a,b)] : null
    case 'quality':
      return event.length === 2 && oneOf(a, ['eligible','flat','careless','incomplete']) ? [cell(kind,a)] : null
    case 'peak':
      if (event.length !== 4 || !field(a) || !oneOf(b,[...BASIC_KEYS,'multiple']) || !oneOf(c,[...SUBJECT_KEYS,'multiple'])) return null
      return [cell('winner',a),cell('total'), ...[['activity',b],['subject',c],['pair',b,c]].flatMap(axis =>
        [cell('peak',a,...axis),cell('reference',...axis)])]
    case 'signature':
      return event.length === 5 && oneOf(a,['winner','control']) && field(b) && oneOf(c,['high','lower']) &&
        oneOf(d,['high','lower','missing']) ? [cell(kind,b,a,c,d),cell('signature-total',b,a)] : null
    case 'switch':
      if (event.length !== 5 || !oneOf(a,WEIGHTS) || !field(b) || !field(c) || !oneOf(d,['0','1','2','3'])) return null
      return [cell(kind,a,b,c), cell('retention',a,b,b === c ? 'same' : 'changed'),
        cell('retention',a,'all',b === c ? 'same' : 'changed'), cell('overlap',a,d),cell('paired',a,b),cell('paired',a,'all')]
    case 'criterion':
      if (event.length !== 5 || !oneOf(a,WEIGHTS) || !oneOf(b,['top1','top3']) || !oneOf(c,['both','current','alternative','neither']) || !field(d)) return null
      return ['all',d].flatMap(f => [cell(kind,a,b,c,f),cell('criterion-total',a,b,f)])
    case 'moment': {
      if (event.length !== 4 || !oneOf(a,BASIC_KEYS) || !oneOf(b,['1','2','3','sum'])) return null
      const value = Number(c)
      if (String(value) !== c || !Number.isInteger(value) || value < (b === 'sum' ? 3 : 1) || value > (b === 'sum' ? 15 : 5)) return null
      return [cell(kind,a,b,c)]
    }
    default: return null
  }
}

export interface StudyReport {
  version: string
  site: SiteId
  counts: Record<string,number>
  reliability: { scale: string; sampleMin: number; alpha: number }[]
}

/** Publish counts only in blocks. Item marginals are used solely to estimate reliability. */
export function groupedReport(site: SiteId, raw: Record<string, number>): StudyReport {
  const counts: Record<string,number> = {}
  for (const [key,n] of Object.entries(raw)) {
    if (!key.startsWith('moment|') && n >= BLOCK) counts[key] = n - n % BLOCK
  }
  const reliability: StudyReport['reliability'] = []
  for (const scale of BASIC_KEYS) {
    const moments = ['1','2','3','sum'].map(arm => {
      let n = 0, sum = 0, squares = 0
      for (let x = 1; x <= 15; x++) {
        const k = raw[cell('moment',scale,arm,String(x))] ?? 0
        n += k; sum += k*x; squares += k*x*x
      }
      return { n, variance: n > 1 ? (squares - sum*sum/n)/(n-1) : 0 }
    })
    const n = Math.min(...moments.map(m => m.n))
    if (n < 30 || moments[3].variance <= 0) continue
    const alpha = 1.5 * (1 - moments.slice(0,3).reduce((s,m) => s+m.variance,0)/moments[3].variance)
    reliability.push({ scale, sampleMin: n - n % BLOCK, alpha: Number(alpha.toFixed(2)) })
  }
  return { site, version: STUDY_VERSION, counts, reliability }
}
