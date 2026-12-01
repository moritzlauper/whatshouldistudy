import type { Grades, QuestionnaireAnswers, Results } from './engine/types.ts'
import { ASSESSMENT_VERSION } from './engine/assessment-version.ts'
import { ASKED_SUBJECTS, INTEREST_LIST, isLikert, longestRun, responseFlags } from './engine/questionnaire.ts'
import { cleanGrades, GRADE_SCALE_IDS } from './engine/grades.ts'
import { FIELD_BY_ID, FIELD_COUNT, VALUE_KEYS } from './taxonomy/fields.ts'
import type { ValueKey } from './taxonomy/fields.ts'
import { PROFILE_BASES } from './usage-stats.ts'
import type { Locale } from './site/config.ts'

export const CASE_SCHEMA = 'questionnaire-case-v1'
export const CASE_LOCALES = ['de-CH', 'de-DE', 'de-AT', 'fr-CH', 'it-CH', 'en']
const itemIds = INTEREST_LIST.map(item => item.id)

/** Explicit projection. Never serialize browser state, import evidence, free text or the random order seed. */
export function questionnaireCase(answers: QuestionnaireAnswers, results: Results, locale: Locale, filters: ValueKey[], visible: Results) {
  const interests = Object.fromEntries(itemIds.filter(id => isLikert(answers.interests?.[id])).map(id => [id, answers.interests![id]]))
  const subjects = Object.fromEntries(ASKED_SUBJECTS.filter(id => isLikert(answers.subjects?.[id]?.enjoy)).map(id => [id, answers.subjects![id]!.enjoy!]))
  const questionnaire = results.riasec.from.includes('questionnaire')
  return {
    schema: CASE_SCHEMA, instrument: ASSESSMENT_VERSION.interests, scoring: ASSESSMENT_VERSION.scoring, locale,
    // Retain the v1 field for older reports; new contributions never send a legacy school grade.
    interests, subjects, grades: null as Grades | null,
    basis: questionnaire ? (results.sources.some(s => s.id !== 'questionnaire') ? 'both' : 'questionnaire') : 'data',
    code: results.riasec.code, riasec: results.riasec.profile,
    confidence: results.confidence, flat: !!results.quality?.flat, topTie: !!results.quality?.topTie,
    ...responseFlags(answers), longestRun: longestRun(answers),
    fields: results.fields.map(({ id, score, tier }) => ({ id, score, tier: tier ?? 1 })),
    filters, filteredFields: visible === results ? null : visible.fields.map(f => f.id),
  }
}

const record = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const integer = (x: unknown, min: number, max: number) => typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max
const known = (x: unknown, options: readonly string[]) => typeof x === 'string' && options.includes(x)
const ratings = (x: unknown, ids: readonly string[]) => record(x) && Object.entries(x).every(([k,v]) => ids.includes(k) && isLikert(v))
const fieldId = (x: unknown) => typeof x === 'string' && Object.hasOwn(FIELD_BY_ID, x)
const keys = ['schema','instrument','scoring','locale','interests','subjects','grades','basis','code','riasec','confidence','flat','topTie','attention','longstring','longestRun','fields','filters','filteredFields']

/** Validate every stored key and value, including nested records. */
export function validCase(x: unknown): x is ReturnType<typeof questionnaireCase> {
  if (!record(x) || Object.keys(x).length !== keys.length || !keys.every(k => Object.hasOwn(x,k))) return false
  if (x.schema !== CASE_SCHEMA || x.instrument !== ASSESSMENT_VERSION.interests || x.scoring !== ASSESSMENT_VERSION.scoring || !known(x.locale, CASE_LOCALES)) return false
  if (!ratings(x.interests, itemIds) || !ratings(x.subjects, ASKED_SUBJECTS)) return false
  if (x.grades !== null && !(record(x.grades) && Object.keys(x.grades).length === 2 && known(x.grades.scale, GRADE_SCALE_IDS) && !!cleanGrades(x.grades))) return false
  if (!Object.keys(x.interests as object).length && !Object.keys(x.subjects as object).length && !x.grades) return false
  if (!known(x.basis, PROFILE_BASES) || !known(x.confidence, ['low','medium','high'])) return false
  if (typeof x.code !== 'string' || (x.code !== '' && (!/^[RIASEC]{3}$/.test(x.code) || new Set(x.code).size !== 3))) return false
  if (!Array.isArray(x.riasec) || x.riasec.length !== 6 || !x.riasec.every(n => typeof n === 'number' && n >= 0 && n <= 1)) return false
  if (![x.flat,x.topTie,x.attention,x.longstring].every(v => typeof v === 'boolean') || !integer(x.longestRun,0,itemIds.length)) return false
  if (!Array.isArray(x.fields) || x.fields.length !== FIELD_COUNT) return false
  if (!x.fields.every(f => record(f) && Object.keys(f).length === 3 && fieldId(f.id) && integer(f.score, 0, 100) && integer(f.tier, 1, FIELD_COUNT))) return false
  if (new Set(x.fields.map(f => f.id)).size !== FIELD_COUNT) return false
  if (!Array.isArray(x.filters) || x.filters.length > VALUE_KEYS.length || !x.filters.every(v => known(v,VALUE_KEYS)) || new Set(x.filters).size !== x.filters.length) return false
  return x.filteredFields === null || (Array.isArray(x.filteredFields) && x.filteredFields.length <= FIELD_COUNT && x.filteredFields.every(fieldId) && new Set(x.filteredFields).size === x.filteredFields.length)
}
