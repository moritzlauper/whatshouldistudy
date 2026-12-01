import type { Big5, Big5Key, Riasec, RiasecKey, SubjectKey, ValueKey } from '../taxonomy/fields.ts'
import type { InstType } from '../institutions.ts'
import type { GradeBand, GradeScaleId } from './grades.ts'
import type { BasicKey } from '../taxonomy/basic-interests.ts'

export type SourceId =
  | 'youtube'
  | 'takeout'
  | 'google-search'
  | 'spotify'
  | 'spotify-export'
  | 'instagram'
  | 'tiktok'
  | 'reddit'
  | 'github'
  | 'questionnaire'

/** One thing a person did or chose: a liked video, a subscribed channel, a saved podcast. */
export interface SignalItem {
  /** Optional semantic reading of this export item, applied only after consent. */
  meaning?: { fields: Record<string, number>; reason: string }
  /** Weaker channel context for a title not individually read by AI. */
  contextMeaning?: { fields: Record<string, number>; reason: string }
  kind: string
  /** Text to classify (title, tags, description excerpt). */
  text: string
  /** How the item is shown as evidence. */
  label: string
  /** Channel, subreddit or show; used for channel-level context and diminishing returns. */
  group?: string
  /** Base weight by kind (a subscription says more than a single view). */
  weight: number
  time?: number
  /** 0..1 prior that the item is about learning, e.g. from the YouTube category. */
  learningPrior?: number
  /** Music listening is analysed for taste, not as an interest in studying music. */
  isMusic?: boolean
  splitCamel?: boolean
  /** Direct field mapping (known subreddit), added on top of the text match. */
  fieldHints?: string[]
  url?: string
  /**
   * About choosing or doing a degree (e.g. a page on a university site); never
   * counts as interest. Unset: decided from the text. Set it where the text
   * carries tags or descriptions, which say «Studium» on plenty of real lessons.
   */
  studyInfo?: boolean
  /** Small field nudges from the platform's own topics (YouTube: Society, Politics …). */
  boost?: Record<string, number>
  /** How the platform files this item (YouTube topic groups), for the source report. */
  platformTopics?: string[]
}

export interface FieldEvidence {
  /** Weighted sum of the field's share over all items. */
  score: number
  /** Number of distinct items that clearly matched. */
  items: number
  /** Distinct months (YYYY-MM) with evidence. */
  months: string[]
  top: Array<{ label: string; kind: string; w: number; url?: string; interpretation?: string; interpretationFromChannel?: boolean }>
  terms: Record<string, number>
}

export interface MusicProfile {
  /** Shares of the five MUSIC dimensions (Rentfrow et al.). */
  dimensions: Record<'mellow' | 'unpretentious' | 'sophisticated' | 'intense' | 'contemporary', number>
  topGenres: Array<{ genre: string; weight: number }>
  diversity: number
  artists: number
}

export interface SourceSummary {
  source: SourceId
  label: string
  collectedAt: string
  /** Raw items read from the source (the "thousands of data points"). */
  dataPoints: number
  /** Sum of effective weights of all non-music items. */
  totalWeight: number
  /** Learning-weighted share numerator. */
  learningWeight: number
  fields: Record<string, FieldEvidence>
  stats: Record<string, number | string>
  span?: { from: string; to: string; months: number }
  /** Activity by hour of day, local time. */
  hours?: number[]
  /** Field weights per year, for the "how your interests moved" chart. */
  timeline?: Record<string, Record<string, number>>
  music?: MusicProfile
  /** Things this source showed about making rather than consuming. */
  maker?: number
  notes?: string[]
  /** Topics (lexicon terms) by key, so single programmes can be matched to what you looked at. */
  topics?: Record<string, Topic>
  /** Items about choosing or doing a degree, left out: how many, for which fields, a few examples. */
  studyInfo?: { n: number; fields: Record<string, number>; ex: string[] }
  /** Version of the reader that made this summary; older ones miss later fixes. */
  v?: number
  /** How the platform itself files what you watched: share of items per topic group, and how many items had topics. */
  platform?: { topics: Record<string, number>; n: number }
}

export interface Topic {
  /** The word as it appeared in your data. */
  w: string
  /** Items that mentioned it. */
  n: number
  /** Weight per year ('0' = undated), so age and a degree under way can be applied later. */
  y: Record<string, number>
  /** Up to two example titles. */
  ex: string[]
}

export interface QuestionnaireAnswers {
  /** Interest items by ID (`math2`), 1..5. Answers saved under older keys (`riasec`, `big5`, `values`) are ignored. */
  interests?: Record<string, number>
  /** Seed of this person's item order. */
  order?: number
  /** How much each asked subject is enjoyed, 1..5. */
  subjects?: Partial<Record<SubjectKey, { enjoy?: number }>>
  /** Legacy data only: no longer asked, displayed or used in new profiles/contributions. */
  grades?: Grades
}

export interface Grades {
  /** The scale the band was chosen on, for showing it again. */
  scale: GradeScaleId
  /** The band of the last maths grade. */
  math: GradeBand
}

/** `any`: every degree programme; continuing education (MAS, DAS, CAS) only when asked for. */
export type DegreeLevel = 'bachelor' | 'master' | 'any' | 'continuing'

export interface Studying {
  field: string
  /** Year the degree started, if known. */
  since?: number
}

export interface Preferences {
  level: DegreeLevel
  /** Only programmes from this kind of higher education institution. */
  institutionType?: InstType
  /** ISO country codes; empty = anywhere. */
  countries: string[]
  /** Max tuition per year in EUR; 0 = no limit. */
  maxTuitionEur: number
  /** A degree already under way: its coursework shouldn't read as interest. */
  studying?: Studying
  /** Where the student is from, for fee categories. */
  origin: 'eu' | 'us' | 'uk' | 'ch' | 'other'
  englishOnly: boolean
}

export interface FieldMatch {
  id: string
  /** Final 0..1 composite. */
  match: number
  /** 0..100 for display. */
  score: number
  components: Partial<Record<'basic' | 'interest' | 'riasec' | 'personality' | 'subjects', number>>
  /** Interest strength before squashing (log-lift, shrunk); for debugging and ranking. */
  interest?: number
  reasons: Reason[]
  evidence: Array<{ label: string; kind: string; source: SourceId; url?: string; interpretation?: string; interpretationFromChannel?: boolean }>
  terms: string[]
  persistence?: number
  sources: SourceId[]
  /** Share of the match from each source and questionnaire part, largest first. */
  contributions?: Array<{ key: string; share: number }>
  /** Group of similar fit, 1 = best; fields in one group are no real order. Absent in older shared results. */
  tier?: number
  /** Values the field typically offers, for the person's own filter. Absent in older shared results. */
  offers?: ValueKey[]
}

/** Why a field matches; rendered per language by the site. */
export type Reason =
  | { k: 'interest'; items: number; months: number }
  | { k: 'riasec'; types: RiasecKey[] }
  | { k: 'riasecLow'; types: RiasecKey[] }
  | { k: 'basic'; keys: BasicKey[] }
  | { k: 'basicLow'; keys: BasicKey[] }
  | { k: 'subjects'; subjects: SubjectKey[] }
  | { k: 'subjectsLow'; subjects: SubjectKey[] }
  | { k: 'values'; values: ValueKey[] }
  | { k: 'personality'; trait: Big5Key; high: boolean }
  | { k: 'hidden' }
  | { k: 'studying'; since?: number }

export interface Insight {
  id: 'datapoints' | 'learning' | 'breadth' | 'consistency' | 'rhythm' | 'maker'
  data: Record<string, number | string | boolean>
}

export interface Results {
  version: 1
  /** Procedure IDs, distinct from wire format version. `locale` is display language, not proof of earlier response language. Absent in older shared results; older ones also carry `personality`. */
  method?: { interests: string; personality?: string; scoring: string; locale?: string }
  generatedAt: string
  dataPoints: number
  sources: Array<{ id: SourceId; label: string; dataPoints: number }>
  confidence: 'low' | 'medium' | 'high'
  fields: FieldMatch[]
  hidden: FieldMatch[]
  riasec: { profile: Riasec; code: string; from: string[] }
  /** Basic interests from the questionnaire, 0..1. Absent without the questionnaire and in older shared results. */
  basic?: Partial<Record<BasicKey, number>>
  /** Enjoyment of the answered school subjects, 0..1. Absent without the questionnaire and in older shared results. */
  subjects?: Partial<Record<SubjectKey, number>>
  /**
   * How the questionnaire was answered. A flat interest profile has no clear
   * direction; careless marks signs of answering without reading; topTie that
   * the first places are closer than the measurement can tell apart.
   */
  quality?: { flat: boolean; careless: boolean; topTie: boolean; differentiation: number; elevation: number; questionnaireLed: boolean }
  /** `z` is a legacy wire name: new scores are centred on 3, not standardised against a population. */
  big5?: { z: Big5; means?: Big5; from: string[]; confidence: number }
  insights: Insight[]
  timeline: Array<{ year: string; fields: Array<{ id: string; share: number }> }>
}

export type { Big5, Big5Key, Riasec }
