import type { ChSalary } from './ch-salary.ts'
/**
 * The programme record every scraper produces and the paid API serves.
 * Shared by the scrapers (Node) and the site (server routes and UI).
 */

export type Level = 'short' | 'bachelor' | 'master' | 'integrated' | 'doctorate' | 'professional' | 'mas' | 'das' | 'cas'

export const LEVEL_LABELS: Record<Level, string> = {
  short: 'Short-cycle / foundation',
  bachelor: "Bachelor's",
  master: "Master's",
  integrated: "Integrated bachelor's + master's",
  doctorate: 'Doctorate',
  professional: 'Professional degree (MD, JD, ...)',
  mas: 'MAS (continuing education)',
  das: 'DAS (continuing education)',
  cas: 'CAS (continuing education)',
}

/**
 * Continuing education for people who already hold a degree (Switzerland:
 * MAS, DAS, CAS; executive MBAs count as MAS). Listed after the degree
 * programmes and ranked only when someone asks for it.
 */
export const CONTINUING: readonly Level[] = ['mas', 'das', 'cas']
export const isContinuing = (level: string) => (CONTINUING as readonly string[]).includes(level)

export interface Programme {
  id: string
  name: string
  institution: string
  country: string
  city?: string
  region?: string
  level: Level
  /** Field ids, primary first. */
  fields: string[]
  /** How sure the field assignment is: 1 = official subject code, lower = from the title. */
  fieldConfidence: number
  languages?: string[]
  tuition?: Tuition
  durationYears?: number
  mode?: 'full-time' | 'part-time' | 'both' | 'distance'
  url?: string
  institutionUrl?: string
  earnings?: { median: number; currency: string; yearsAfter: number }
  debt?: { median: number; currency: string }
  admissionRate?: number
  selective?: boolean
  capacity?: number
  public?: boolean
  /** Who can apply (Switzerland: which Matura). */
  admission?: string
  /** Swiss institution type: uni, eth, fh, ph. */
  institutionType?: string
  /** Specialisations and keywords, where the source lists them. */
  focus?: string[]
  /** The degree it awards («Bachelor of Science BFH en Agronomie»). */
  degreeTitle?: string
  ects?: number
  /** Application deadline as the institution writes it («30. April»). */
  deadline?: string
  /** Closed to new students from this term on: the institution's own notice. */
  closedFrom?: { term: 'autumn' | 'spring'; year: number }
  /** The programme that takes new students instead, as the institution names it. */
  successor?: string
  /** The programme's own admission rule, beyond the general one in `admission`. */
  requirements?: string
  /** Prior degrees that admit to a master's. */
  priorStudies?: string[]
  department?: string
  /** Institutions that run it together («ETH Zürich, PSI»). */
  partners?: string
  /** Languages used for part of the teaching. */
  otherLanguages?: string[]
  /** Study and examination regulations. */
  regulationsUrl?: string
  /** A short description from the institution. */
  description?: string
  /** For a major listed as its own row: the id of the programme it belongs to. */
  parent?: string
  source: string
  /** ISO date the programme first appeared in our data. */
  firstSeen?: string
  updated: string
}

/**
 * The free public catalogue: what a programme is, where, who gets in and its
 * focus, with the facts the institution publishes (degree, ECTS, deadline,
 * own admission rule), without what the paid list adds (fees by citizenship, earnings, debt,
 * admission rates, capacity) and without the institutions' own descriptions.
 * One file per country, for search and the programme pages.
 */
export const CATALOGUE_KEYS = ['id', 'name', 'institution', 'city', 'region', 'level', 'fields', 'languages', 'durationYears', 'mode', 'url', 'institutionUrl', 'institutionType', 'public', 'parent', 'admission', 'focus', 'degreeTitle', 'ects', 'deadline', 'closedFrom', 'successor', 'requirements', 'priorStudies', 'department', 'partners', 'otherLanguages', 'regulationsUrl'] as const
export type CatalogueEntry = Pick<Programme, (typeof CATALOGUE_KEYS)[number]>

export interface CatalogueShard {
  country: string
  updated: string
  count: number
  programmes: CatalogueEntry[]
}

export function toCatalogueEntry(p: Programme): CatalogueEntry {
  const out: Record<string, unknown> = {}
  for (const k of CATALOGUE_KEYS) if (p[k] !== undefined) out[k] = p[k]
  return out as unknown as CatalogueEntry
}

export interface Tuition {
  currency: string
  /** Fee for students from the country (US: in-state). */
  domestic?: number
  /** Fee for EU/EEA students where that differs (France, Ireland, ...). */
  eu?: number
  /** Fee for everyone else (US: out-of-state). */
  international?: number
  estimated?: boolean
  /** The fee covers the whole programme, not a year (continuing education). */
  total?: boolean
  note?: string
}

export interface ProgrammeShard {
  field: string
  updated: string
  count: number
  programmes: Programme[]
}

export interface ResearchInstitution {
  id: string
  name: string
  country: string
  city?: string
  url?: string
  /** 0..1 within the country for this field. */
  strength: number
  works: number
}

export interface ResearchShard {
  field: string
  updated: string
  byCountry: Record<string, ResearchInstitution[]>
}

export interface SourceStatus {
  id: string
  name: string
  countries: string[]
  ok: boolean
  count: number
  fetchedAt?: string
  error?: string
  url: string
  licence: string
  /** The licence text (or the publisher's terms), for the attribution the licence asks for. */
  licenceUrl?: string
}

export interface DataMeta {
  updated: string
  sources: SourceStatus[]
  /** EUR per unit of each currency. */
  fx: Record<string, number>
  /** Programme counts per field and country. */
  counts: Record<string, Record<string, number>>
  totals: { programmes: number; countries: number; institutions: number; newLast90Days?: number }
  /** Per country: programmes, institutions, and programmes per kind of institution. */
  byCountry?: Record<string, { programmes: number; institutions: number; byType: Record<string, number>; continuing?: number }>
  unclassified: number
}

export interface FieldStat {
  programmes: number
  countries: number
  /** Median US earnings for bachelor's graduates, 1 year after (USD). */
  usMedianEarnings?: number
  /** Rank of usMedianEarnings among fields (0..1). */
  salaryPercentile?: number
  /** Swiss median income one year after graduating (BFS). */
  ch?: ChSalary
  /** Rank of the Swiss salary among fields (0..1). */
  chSalaryPercentile?: number
}

/** Stable short id from the identifying parts of a programme. */
export function programmeId(parts: Array<string | number | undefined>): string {
  const s = parts.map((p) => String(p ?? '').toLowerCase().trim()).join('|')
  // FNV-1a, 52 bits, base36: stable across runs and platforms.
  let h1 = 0x811c9dc5
  let h2 = 0x1000193
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0
  }
  return (h1.toString(36) + (h2 & 0xfffff).toString(36)).padStart(10, '0')
}
