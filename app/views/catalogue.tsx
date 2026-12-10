import Link from 'next/link'
import { Fragment } from 'react'
import { notFound } from 'next/navigation'
import { CATALOGUE_COUNTRIES, LEVEL_ORDER, LINK_ONLY, hasProgrammePages, programmeSlug } from '@/lib/catalogue.ts'
import { COUNTRIES, flag } from '@/lib/countries.ts'
import { ADMISSION, SCHOOL_TYPES, TYPE_STYLE, admissionText, typeLabel } from '@/lib/institutions.ts'
import type { InstType } from '@/lib/institutions.ts'
import { isContinuing, toCatalogueEntry } from '@/lib/programmes.ts'
import type { CatalogueEntry, DataMeta, Level } from '@/lib/programmes.ts'
import { getCatalogue, getMeta, getShard, getStats } from '@/lib/server/data.ts'
import { catalogueText } from '@/lib/site/catalogue-text.ts'
import { isLocal } from '@/lib/site/config.ts'
import type { Locale, SiteProps } from '@/lib/site/config.ts'
import { kit } from '@/lib/site/kit.ts'
import type { Kit } from '@/lib/site/kit.ts'
import { pageUrl } from '@/lib/site/meta.ts'
import { countryLabel, fieldBlurb, fieldCareers, fieldName, fmtMoney, fmtNumber, groupLabel, levelLabel, townName } from '@/lib/site/labels.ts'
import { FIELDS, FIELD_BY_ID, GROUP_LABELS } from '@/lib/taxonomy/fields.ts'
import type { FieldGroup } from '@/lib/taxonomy/fields.ts'
import { CatalogueRow, languageName } from '../ui/catalogue-row.tsx'
import { CatalogueSearch, MoreAt, TypeCard } from '../ui/catalogue-search.tsx'
import { InstitutionGate, LevelSection } from '../ui/institution-filter.tsx'
import { JsonLd, breadcrumbLd } from '../ui/json-ld.tsx'
import { Burst, Sparkle } from '../ui/shapes.tsx'

/** At most this many programmes are listed on a field page; above it, each institution shows its first few, or only its count. */
const ROW_BUDGET = 300
/** Institutions per level listed by name where a field page shows counts only. */
const COMPACT_MAX = 150
const TOP_INSTITUTIONS = 60

const lang = (locale: Locale) => (locale === 'en' ? 'en' : locale.startsWith('de-') ? 'de' : locale === 'fr-CH' ? 'fr' : 'it')

/** "in Switzerland" in the page's language. */
export function inCountry(cc: string, locale: Locale): string {
  return catalogueText(locale).inCountry(cc, COUNTRIES[cc]?.name ?? cc)
}

/** Programmes and institutions of a country, or null where we have none. */
export function countryTotals(meta: DataMeta | null, cc: string) {
  const c = meta?.byCountry?.[cc]
  if (!c?.programmes || !CATALOGUE_COUNTRIES.includes(cc)) return null
  return c
}

const fieldCount = (meta: DataMeta | null, id: string, cc: string) => meta?.counts[id]?.[cc] ?? 0

function list(items: string[], intl: string): string {
  try {
    return new Intl.ListFormat(intl, { type: 'conjunction' }).format(items)
  } catch {
    return items.join(', ')
  }
}

/** The towns a field is taught in, those with the most programmes first, up to `max` and then how many more. */
export function placesOf(programmes: Array<Pick<CatalogueEntry, 'city'>>, locale: Locale, max: number): string {
  const n = new Map<string, number>()
  for (const p of programmes) if (p.city) n.set(p.city, (n.get(p.city) ?? 0) + 1)
  const towns = [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], locale)).map(([town]) => townName(town, locale))
  if (!towns.length) return ''
  // «and 1 other place» says less than the place itself.
  const more = towns.length - max > 1 ? towns.length - max : 0
  return list(more ? [...towns.slice(0, max), catalogueText(locale).morePlaces(fmtNumber(more, locale))] : towns, locale)
}

/** The teaching languages with how many programmes use each, the most frequent first; programmes that name none are left out. */
export function languagesOf(programmes: Array<Pick<CatalogueEntry, 'languages'>>, locale: Locale): string {
  const n = new Map<string, number>()
  for (const p of programmes) for (const l of new Set(p.languages ?? [])) n.set(l, (n.get(l) ?? 0) + 1)
  return [...n.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([l, count]) => `${languageName(l, locale)} (${fmtNumber(count, locale)})`)
    .join(', ')
}

export function fmtDate(iso: string | undefined, intl: string): string {
  return iso ? new Date(iso).toLocaleDateString(intl, { day: 'numeric', month: 'long', year: 'numeric' }) : ''
}

export function crumbs(k: Kit, cc?: string, field?: { id: string; name: string }): Array<[string, string]> {
  const { site, locale, conf } = k
  const ct = catalogueText(locale)
  const out: Array<[string, string]> = [[conf.name, pageUrl(site, (r) => r.home, locale)]]
  if (!isLocal(site)) out.push([ct.indexTitle, pageUrl(site, (r) => r.programmes, locale)])
  if (cc) out.push([isLocal(site) ? ct.nav : countryLabel(cc, k.intl), pageUrl(site, (r) => r.country(cc), locale)])
  if (cc && field) out.push([field.name, pageUrl(site, (r) => r.countryField(cc, field.id), locale)])
  return out
}

export function Cta({ k, title }: { k: Kit; title: string }) {
  const ct = catalogueText(k.locale)
  return (
    <div className="card relative mt-14 overflow-hidden bg-accent p-8 text-accent-ink sm:p-10">
      <Sparkle className="float absolute right-8 top-8" size={54} color="var(--yellow)" />
      <h2 className="max-w-2xl font-display text-4xl">{title}</h2>
      <p className="mt-3 max-w-2xl opacity-85">{ct.ctaText}</p>
      <Link href={k.r.start} className="btn btn-lime btn-lg mt-7">
        {ct.cta} →
      </Link>
    </div>
  )
}

/** Global site: every country with programme data. */
export async function CatalogueIndexView({ site, base, locale: selectedLocale }: SiteProps) {
  const k = kit(site, base, selectedLocale)
  const { r, intl, locale } = k
  const ct = catalogueText(locale)
  const { meta } = await getMeta()
  const countries = CATALOGUE_COUNTRIES.map((cc) => ({ cc, c: countryTotals(meta, cc) }))
    .filter((x): x is { cc: string; c: NonNullable<typeof x.c> } => !!x.c)
    .sort((a, b) => b.c.programmes - a.c.programmes)
  const total = countries.reduce((s, x) => s + x.c.programmes, 0)
  return (
    <div className="mx-auto max-w-5xl px-4 pt-12 sm:px-6">
      <JsonLd data={breadcrumbLd(crumbs(k))} />
      <h1 className="font-display text-5xl sm:text-6xl">{ct.indexTitle}</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">{ct.indexLead(fmtNumber(total, intl), countries.length)}</p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {countries.map(({ cc, c }) => (
          <Link key={cc} href={r.country(cc)} className="card-sm card-pop flex items-center gap-4 p-5">
            <span className="text-4xl" aria-hidden="true">{flag(cc)}</span>
            <span>
              <span className="block font-display text-2xl leading-tight">{countryLabel(cc, intl)}</span>
              <span className="text-sm text-muted">
                {ct.programmesShort(fmtNumber(c.programmes, intl))} · {ct.institutionsShort(fmtNumber(c.institutions, intl))}
              </span>
            </span>
          </Link>
        ))}
      </div>
      <Cta k={k} title={ct.ctaTitle} />
    </div>
  )
}

/** One country: search, kinds of institution, fields, institutions, fees and sources. */
export async function CountryView({ site, base, locale: selectedLocale, country: cc }: SiteProps & { country: string }) {
  const k = kit(site, base, selectedLocale)
  const { r, intl, locale } = k
  const ct = catalogueText(locale)
  const [{ meta }, catalogue] = await Promise.all([getMeta(), getCatalogue(cc)])
  const totals = countryTotals(meta, cc)
  if (!totals) {
    if (LINK_ONLY[cc]) return <LinkOnlyCountry k={k} cc={cc} />
    notFound()
  }
  const inC = inCountry(cc, locale)
  const sources = (meta?.sources ?? []).filter((s) => s.countries.includes(cc) && s.count > 0 && s.id !== 'ch-bfs-salaries')
  const fields = FIELDS.filter((f) => fieldCount(meta, f.id, cc) > 0)
  const groups = (Object.keys(GROUP_LABELS) as FieldGroup[]).filter((g) => fields.some((f) => f.group === g))
  const types = Object.entries(totals.byType)
    .filter(([type]) => type in TYPE_STYLE)
    .sort((a, b) => b[1] - a[1]) as Array<[InstType, number]>
  const levels = LEVEL_ORDER.filter((l) => catalogue?.programmes.some((p) => p.level === l) ?? l === 'bachelor')

  // Institutions by number of programmes, with their website.
  const institutions = new Map<string, { name: string; n: number; url?: string; city?: string }>()
  for (const p of catalogue?.programmes ?? []) {
    if (isContinuing(p.level)) continue
    const e = institutions.get(p.institution) ?? { name: p.institution, n: 0, url: p.institutionUrl, city: p.city }
    e.n++
    institutions.set(p.institution, e)
  }
  const topInstitutions = [...institutions.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, intl)).slice(0, TOP_INSTITUTIONS)
  const fees = ct.fees[cc] ?? (locale === 'en' ? COUNTRIES[cc]?.typicalTuition : undefined)

  return (
    <div className="mx-auto max-w-5xl px-4 pt-12 sm:px-6">
      <JsonLd data={breadcrumbLd(crumbs(k, cc))} />
      {!isLocal(site) && (
        <Link href={r.programmes} className="text-sm font-semibold text-muted hover:text-ink">
          ← {ct.indexTitle}
        </Link>
      )}
      <div className="relative mt-5">
        <Burst className="spin-slow absolute -right-2 -top-6 hidden sm:block" size={110} color="var(--lime)" />
        <h1 className="hyphens-auto break-words font-display text-5xl sm:pr-28 sm:text-6xl">{ct.h1(inC)}</h1>
        <p className="mt-5 max-w-3xl text-xl text-muted">{ct.lead(fmtNumber(totals.programmes, intl), fmtNumber(totals.institutions, intl), list(sources.map((s) => s.name), intl))}</p>
        <p className="mt-2 text-sm text-muted">{ct.updated(fmtDate(meta?.updated, intl))}</p>
      </div>

      <div className="mt-8 grid grid-cols-3 gap-3 sm:max-w-xl">
        {[
          [ct.statProgrammes, totals.programmes],
          [ct.statInstitutions, totals.institutions],
          [ct.statFields, fields.length],
        ].map(([label, n]) => (
          <div key={label} className="card-sm p-4">
            <div className="font-display text-3xl">{fmtNumber(n as number, intl)}</div>
            <div className="text-xs font-bold text-muted">{label}</div>
          </div>
        ))}
      </div>

      <div id="search" className="mt-10 scroll-mt-24">
        {LINK_ONLY[cc] ? (
          <SourceLink title={ct.linkCountryTitle} text={ct.linkCountryText(LINK_ONLY[cc].name)} href={LINK_ONLY[cc].home} label={ct.linkOpen(LINK_ONLY[cc].name)} />
        ) : (
          <CatalogueSearch country={cc} levels={levels} title={ct.search.label} />
        )}
      </div>

      {types.length > 1 && (
        <section className="mt-14">
          <h2 className="font-display text-3xl">{ct.typesTitle}</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {types.map(([type, n]) => {
              const admission = admissionText(cc, type, lang(locale))
              const body = (
                <>
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-line text-xl" style={{ background: TYPE_STYLE[type].color }} aria-hidden="true">
                      {TYPE_STYLE[type].glyph}
                    </span>
                    <span>
                      <span className="block font-bold">{typeLabel(type, cc, lang(locale))}</span>
                      <span className="text-xs text-muted">{ct.programmesShort(fmtNumber(n, intl))}</span>
                    </span>
                  </div>
                  {admission && (
                    <p className="mt-3 text-sm text-muted">
                      <span className="font-bold text-ink">{ct.admission}:</span> {admission}
                    </p>
                  )}
                  {!LINK_ONLY[cc] && <p className="mt-3 text-sm font-bold text-accent">{ct.search.showType} →</p>}
                </>
              )
              return LINK_ONLY[cc] ? (
                <div key={type} className="card-sm p-5">{body}</div>
              ) : (
                <TypeCard key={type} type={type} className="card-sm p-5 transition">{body}</TypeCard>
              )
            })}
          </div>
        </section>
      )}

      <section className="mt-14">
        <h2 className="font-display text-3xl">{ct.fieldsTitle}</h2>
        <p className="mt-2 text-muted">{ct.fieldsSub(inC)}</p>
        {groups.map((g) => (
          <div key={g} className="mt-8">
            <h3 className="text-sm font-bold uppercase tracking-wider text-muted">{groupLabel(g, locale)}</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {fields
                .filter((f) => f.group === g)
                .map((f) => (
                  <Link key={f.id} href={r.countryField(cc, f.id)} className="card-sm card-pop flex items-center gap-3 p-4">
                    <span className="min-w-0">
                      <span className="block hyphens-auto break-words font-bold leading-tight">{fieldName(f.id, locale)}</span>
                      <span className="text-xs text-muted">{ct.programmesShort(fmtNumber(fieldCount(meta, f.id, cc), intl))}</span>
                    </span>
                  </Link>
                ))}
            </div>
          </div>
        ))}
      </section>

      {topInstitutions.length > 0 && (
        <section className="card mt-14 p-6">
          <h2 className="font-display text-3xl">{ct.institutionsTitle}</h2>
          <p className="mt-1 text-sm text-muted">{institutions.size > TOP_INSTITUTIONS ? ct.institutionsSub(TOP_INSTITUTIONS) : ct.institutionsAll}</p>
          <ul className="mt-4 grid gap-x-6 sm:grid-cols-2">
            {topInstitutions.map((i) => (
              <li key={i.name} className="flex items-baseline justify-between gap-3 border-b border-line/15 py-2">
                {i.url ? (
                  <a href={i.url} target="_blank" rel="noopener" className="min-w-0 font-semibold hover:text-accent">
                    {i.name}
                  </a>
                ) : (
                  <span className="min-w-0 font-semibold">{i.name}</span>
                )}
                <span className="shrink-0 text-xs text-muted">{fmtNumber(i.n, intl)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-10 grid gap-5 md:grid-cols-2">
        {fees && (
          <section className="card-sm p-6">
            <h2 className="font-display text-2xl">{ct.feesTitle}</h2>
            <p className="mt-2 text-sm text-muted">{fees}</p>
          </section>
        )}
        <section className="card-sm p-6">
          <h2 className="font-display text-2xl">{ct.sourcesTitle}</h2>
          <p className="mt-2 text-sm text-muted">{ct.sourcesText}</p>
          <ul className="mt-3 grid gap-1 text-sm">
            {sources.map((s) => (
              <li key={s.id}>
                <a href={s.url} target="_blank" rel="noopener" className="font-semibold hover:text-accent">
                  {s.name}
                </a>
                <span className="text-xs text-muted">
                  {' · '}
                  {s.licenceUrl ? (
                    <a href={s.licenceUrl} target="_blank" rel="noopener license" className="hover:text-ink">
                      {s.licence}
                    </a>
                  ) : (
                    s.licence
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <Cta k={k} title={ct.ctaTitle} />

      {!isLocal(site) && meta && (
        <section className="mt-12">
          <h2 className="font-display text-2xl">{ct.otherCountries}</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {CATALOGUE_COUNTRIES.filter((x) => x !== cc && countryTotals(meta, x)).map((x) => (
              <Link key={x} href={r.country(x)} className="chip hover:-translate-y-0.5">
                {flag(x)} {countryLabel(x, intl)}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

/** Programmes per institution and level that keep the page under ROW_BUDGET rows: all if they fit, 0 if not even one each does. */
function rowsPerGroup(sizes: number[]): number {
  if (sizes.reduce((s, n) => s + n, 0) <= ROW_BUDGET) return Infinity
  let limit = Math.max(...sizes)
  while (limit > 0 && sizes.reduce((s, n) => s + Math.min(n, limit), 0) > ROW_BUDGET) limit--
  return limit
}

/** Where a country's source has no open licence: the way to its own search. */
function SourceLink({ title, text, href, label }: { title: string; text: string; href: string; label: string }) {
  return (
    <div className="card p-5 sm:p-6">
      <h2 className="font-display text-2xl">{title}</h2>
      <p className="mt-2 max-w-3xl text-muted">{text}</p>
      <a href={href} target="_blank" rel="noopener" className="btn btn-primary mt-4">
        {label} ↗
      </a>
    </div>
  )
}

/** The ways in that a country's own institutions offer: admission per kind of institution. */
function Admissions({ k, cc }: { k: Kit; cc: string }) {
  const ct = catalogueText(k.locale)
  const list = (SCHOOL_TYPES[cc] ?? []).map((type) => [type, admissionText(cc, type, lang(k.locale))] as const).filter(([, a]) => a)
  if (!list.length) return null
  return (
    <section className="card-sm p-6">
      <h2 className="font-display text-2xl">{ct.admissionTitle}</h2>
      <ul className="mt-3 grid gap-3 text-sm">
        {list.map(([type, a]) => (
          <li key={type}>
            <span className="font-bold">{typeLabel(type, cc, lang(k.locale))}:</span> <span className="text-muted">{a}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * A country whose source has no open licence and no data with us: every field
 * links to the official search there. Nothing of the source is shown or kept.
 */
function LinkOnlyCountry({ k, cc }: { k: Kit; cc: string }) {
  const { r, locale } = k
  const ct = catalogueText(locale)
  const src = LINK_ONLY[cc]
  const inC = inCountry(cc, locale)
  const fees = ct.fees[cc]
  const groups = (Object.keys(GROUP_LABELS) as FieldGroup[]).filter((g) => FIELDS.some((f) => f.group === g))
  return (
    <div className="mx-auto max-w-5xl px-4 pt-12 sm:px-6">
      <JsonLd data={breadcrumbLd(crumbs(k, cc))} />
      <div className="relative">
        <Burst className="spin-slow absolute -right-2 -top-6 hidden sm:block" size={110} color="var(--lime)" />
        <h1 className="hyphens-auto break-words font-display text-5xl sm:pr-28 sm:text-6xl">{ct.h1(inC)}</h1>
      </div>
      <div className="mt-8">
        <SourceLink title={ct.linkCountryTitle} text={ct.linkOnlyLead(inC, src.name)} href={src.home} label={ct.linkOpen(src.name)} />
      </div>
      <section className="mt-14">
        <h2 className="font-display text-3xl">{ct.fieldsTitle}</h2>
        {groups.map((g) => (
          <div key={g} className="mt-8">
            <h3 className="text-sm font-bold uppercase tracking-wider text-muted">{groupLabel(g, locale)}</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {FIELDS.filter((f) => f.group === g).map((f) => (
                <Link key={f.id} href={r.countryField(cc, f.id)} className="card-sm card-pop flex items-center gap-3 p-4">
                  <span className="min-w-0 hyphens-auto break-words font-bold leading-tight">{fieldName(f.id, locale)}</span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>
      <div className="mt-10 grid gap-5 md:grid-cols-2">
        {fees && (
          <section className="card-sm p-6">
            <h2 className="font-display text-2xl">{ct.feesTitle}</h2>
            <p className="mt-2 text-sm text-muted">{fees}</p>
          </section>
        )}
        <Admissions k={k} cc={cc} />
      </div>
      <Cta k={k} title={ct.ctaTitle} />
    </div>
  )
}

/** One field in a link-only country: what the field is, and the official search for it. */
function LinkOnlyField({ k, cc, id }: { k: Kit; cc: string; id: string }) {
  const { r, locale } = k
  const ct = catalogueText(locale)
  const src = LINK_ONLY[cc]
  const name = fieldName(id, locale)
  const inC = inCountry(cc, locale)
  const f = FIELD_BY_ID[id]
  const related = FIELDS.filter((x) => x.id !== id && x.group === f.group).slice(0, 6)
  return (
    <div className="mx-auto max-w-5xl px-4 pt-12 sm:px-6">
      <JsonLd data={breadcrumbLd(crumbs(k, cc, { id, name }))} />
      <Link href={r.country(cc)} className="text-sm font-semibold text-muted hover:text-ink">
        ← {ct.allProgrammes(inC)}
      </Link>
      <div className="relative mt-5">
        <h1 className="hyphens-auto break-words font-display text-5xl sm:text-6xl">{ct.fieldH1(name, inC)}</h1>
      </div>
      <div className="mt-8">
        <SourceLink title={ct.linkOnlyFieldTitle(name)} text={ct.linkOnlyFieldText(name, src.name)} href={src.search(fieldName(id, 'de-DE'))} label={ct.linkOpen(src.name)} />
      </div>
      <div className="mt-10 grid gap-5 md:grid-cols-[1.3fr_1fr]">
        <section className="card p-6">
          <h2 className="font-display text-2xl">{ct.aboutTitle(name)}</h2>
          <p className="mt-2 text-muted">{fieldBlurb(id, locale)}</p>
          <h3 className="mt-5 font-bold">{ct.careers}</h3>
          <p className="mt-1 text-sm text-muted">{fieldCareers(id, locale).join(' · ')}</p>
          <Link href={r.field(id)} className="mt-5 inline-block font-bold text-accent hover:underline">
            {ct.aboutMore(name)} →
          </Link>
        </section>
        <Admissions k={k} cc={cc} />
      </div>
      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="font-display text-3xl">{ct.relatedTitle(inC)}</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((x) => (
              <Link key={x.id} href={r.countryField(cc, x.id)} className="card-sm card-pop flex items-center gap-3 p-4">
                <span className="font-bold">{fieldName(x.id, locale)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <Cta k={k} title={ct.fieldCtaTitle(name)} />
    </div>
  )
}

/** Every programme of one field in one country, by level and institution. */
export async function CountryFieldView({ site, base, locale: selectedLocale, country: cc, id }: SiteProps & { country: string; id: string }) {
  const k = kit(site, base, selectedLocale)
  const { r, intl, locale, t } = k
  const ct = catalogueText(locale)
  const f = FIELD_BY_ID[id]
  if (!f) notFound()
  const [{ meta }, shard, stats] = await Promise.all([getMeta(), getShard(id), getStats()])
  // Only the catalogue's own fields reach the page; fees, earnings and admission rates stay in the paid list.
  const programmes: CatalogueEntry[] = countryTotals(meta, cc) ? (shard?.programmes ?? []).filter((p) => p.country === cc).map(toCatalogueEntry) : []
  if (!programmes.length) {
    if (LINK_ONLY[cc]) return <LinkOnlyField k={k} cc={cc} id={id} />
    notFound()
  }
  const name = fieldName(id, locale)
  const inC = inCountry(cc, locale)
  // Continuing education comes after the degree programmes and stays out of their numbers.
  const degrees = programmes.filter((p) => !isContinuing(p.level))
  const continuing = programmes.length - degrees.length
  const counted = degrees.length ? degrees : programmes

  const byLevel = LEVEL_ORDER.map((level) => {
    const insts = new Map<string, CatalogueEntry[]>()
    let n = 0
    for (const p of programmes) {
      if (p.level !== level) continue
      if (!insts.has(p.institution)) insts.set(p.institution, [])
      insts.get(p.institution)!.push(p)
      n++
    }
    return { level, institutions: [...insts.entries()].sort((a, b) => a[0].localeCompare(b[0], intl)), n }
  }).filter((l) => l.n > 0)
  const linkOnly = LINK_ONLY[cc]
  // Without a licence, institutions and counts only; above the budget, the first programmes of each.
  // Each part has its own row budget, so a long list of courses does not shorten the degree programmes.
  const groupSizes = (wb: boolean) => byLevel.filter((l) => isContinuing(l.level) === wb).flatMap((l) => l.institutions.map(([, ps]) => ps.length))
  const limits = { degree: linkOnly ? 0 : rowsPerGroup(groupSizes(false)), continuing: linkOnly ? 0 : rowsPerGroup(groupSizes(true)) }
  const firstContinuing = byLevel.find((l) => isContinuing(l.level))?.level
  const institutionCount = new Set(counted.map((p) => p.institution)).size
  const levelsText = list(byLevel.filter((l) => isContinuing(l.level) === !degrees.length).map((l) => ct.levelCount(fmtNumber(l.n, intl), levelLabel(l.level, locale))), intl)
  const types = [...new Set(programmes.map((p) => p.institutionType).filter((x): x is InstType => !!x && x in TYPE_STYLE))]
  const admissions = types.map((type) => [type, admissionText(cc, type, lang(locale))] as const).filter(([, a]) => a && ADMISSION[cc])
  const s = stats[id]
  const earnings =
    cc === 'CH' && s?.ch
      ? [ct.earningsCh, [s.ch.uhMaster && `${t.earnings.uhMaster}: ${fmtMoney(s.ch.uhMaster, 'CHF', intl)}`, s.ch.fhBachelor && `${t.earnings.fhBachelor}: ${fmtMoney(s.ch.fhBachelor, 'CHF', intl)}`].filter(Boolean).join(' · '), t.earnings.chSource(s.ch.year)]
      : cc === 'US' && s?.usMedianEarnings
        ? [ct.earningsUs, fmtMoney(s.usMedianEarnings, 'USD', intl), t.earnings.usSource]
        : null
  // Where and in which language the field's degree programmes are taught.
  const places = placesOf(counted, locale, 8)
  const languages = languagesOf(counted, locale)
  const related = FIELDS.filter((x) => x.id !== id && x.group === f.group && fieldCount(meta, x.id, cc) > 0)
    .sort((a, b) => fieldCount(meta, b.id, cc) - fieldCount(meta, a.id, cc))
    .slice(0, 6)

  return (
    <div className="mx-auto max-w-5xl px-4 pt-12 sm:px-6">
      <JsonLd data={breadcrumbLd(crumbs(k, cc, { id, name }))} />
      <Link href={r.country(cc)} className="text-sm font-semibold text-muted hover:text-ink">
        ← {ct.allProgrammes(inC)}
      </Link>
      <div className="relative mt-5">
        <Burst className="spin-slow absolute -right-2 -top-6 hidden sm:block" size={110} color="var(--yellow)" />
        <h1 className="hyphens-auto break-words font-display text-5xl sm:pr-28 sm:text-6xl">{ct.fieldH1(name, inC)}</h1>
        <p className="mt-5 max-w-3xl text-xl text-muted">
          {ct.fieldSummary(name, inC, fmtNumber(counted.length, intl), fmtNumber(institutionCount, intl), levelsText)}
          {degrees.length > 0 && continuing > 0 && ` ${ct.continuingSummary(fmtNumber(continuing, intl))}`}
        </p>
        {(places || languages) && (
          <p className="mt-3 max-w-3xl text-muted">
            {[places && ct.fieldPlaces(name, places), languages && ct.fieldLanguages(languages)].filter(Boolean).join(' ')}
          </p>
        )}
        {byLevel.length > 1 && (
          <nav className="mt-5 flex flex-wrap gap-2">
            {byLevel.map((l) => (
              <a key={l.level} href={`#${l.level}`} className="chip">
                {levelLabel(l.level, locale)} <span className="text-muted">{fmtNumber(l.n, intl)}</span>
              </a>
            ))}
          </nav>
        )}
      </div>

      <div className="mt-10">
        {linkOnly ? (
          <SourceLink
            title={ct.linkFieldTitle(name, fmtNumber(programmes.length, intl))}
            text={ct.linkFieldText(linkOnly.name)}
            href={linkOnly.search(fieldName(id, 'de-DE'))}
            label={ct.linkOpen(linkOnly.name)}
          />
        ) : (
          <CatalogueSearch country={cc} field={id} levels={byLevel.map((l) => l.level)} title={ct.searchIn(name)} institutions={[...new Set(programmes.map((p) => p.institution))].sort((a, b) => a.localeCompare(b, intl))} />
        )}
      </div>

      {byLevel.map((l) => {
        const limit = isContinuing(l.level) ? limits.continuing : limits.degree
        return (
        <Fragment key={l.level}>
        {l.level === firstContinuing && (
          <InstitutionGate names={programmes.filter((p) => isContinuing(p.level)).map((p) => p.institution)}>
            <div className="mt-16 border-t-2 border-line pt-10">
              <h2 className="font-display text-4xl">{ct.continuingTitle}</h2>
              <p className="mt-3 max-w-3xl text-muted">{ct.continuingText}</p>
            </div>
          </InstitutionGate>
        )}
        <LevelSection id={l.level} label={levelLabel(l.level, locale)} counts={Object.fromEntries([['', fmtNumber(l.n, intl)], ...l.institutions.map(([inst, ps]) => [inst, fmtNumber(ps.length, intl)])])}>
          {limit === 0 ? (
            <>
              <ul className="card-sm mt-5 grid gap-x-6 p-5 sm:grid-cols-2">
                {[...l.institutions]
                  .sort((a, b) => b[1].length - a[1].length)
                  .slice(0, COMPACT_MAX)
                  .map(([inst, ps]) => (
                    <InstitutionGate key={inst} names={[inst]}>
                    <li className="flex items-baseline justify-between gap-3 border-b border-line/15 py-2">
                      <span className="min-w-0 font-semibold">{inst}</span>
                      {linkOnly ? (
                        <span className="shrink-0 text-xs text-muted">{fmtNumber(ps.length, intl)}</span>
                      ) : (
                        <MoreAt label={ct.programmesShort(fmtNumber(ps.length, intl))} q={inst} level={l.level} />
                      )}
                    </li>
                    </InstitutionGate>
                  ))}
              </ul>
              {l.institutions.length > COMPACT_MAX && !linkOnly && <p className="mt-2 text-sm text-muted">{ct.moreInstitutions(fmtNumber(l.institutions.length - COMPACT_MAX, intl))}</p>}
            </>
          ) : (
            <div className="mt-5 grid gap-4">
              {l.institutions.map(([inst, ps]) => {
                const first = ps[0]
                const type = first.institutionType as InstType | undefined
                // With a single programme with its own page, the whole card opens that page.
                const single = ps.length === 1 && hasProgrammePages(cc)
                return (
                  <InstitutionGate key={inst} names={[inst]}>
                  <div className={single ? 'card-sm relative p-5 transition-colors hover:bg-surface-2' : 'card-sm p-5'}>
                    <h3 className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-display text-xl leading-tight">{inst}</span>
                      {type && type in TYPE_STYLE && (
                        <span className="chip on-color text-xs" style={{ background: TYPE_STYLE[type].color }}>
                          {typeLabel(type, cc, lang(locale))}
                        </span>
                      )}
                      {first.institutionUrl && (
                        <a href={first.institutionUrl} target="_blank" rel="noopener" className="relative z-10 text-xs font-bold text-accent hover:underline">
                          {ct.search.website} ↗
                        </a>
                      )}
                    </h3>
                    <ul className="mt-2">
                      {ps.slice(0, limit).map((p) => (
                        <CatalogueRow key={p.id} p={p} country={cc} locale={locale} showLevel={false} stretch={single} fieldHref={(x) => r.countryField(cc, x)} href={hasProgrammePages(cc) ? r.programme(cc, p.fields[0], programmeSlug(p)) : undefined} />
                      ))}
                    </ul>
                    {ps.length > limit && <MoreAt label={ct.moreAt(fmtNumber(ps.length - limit, intl))} q={inst} level={l.level} />}
                  </div>
                  </InstitutionGate>
                )
              })}
            </div>
          )}
        </LevelSection>
        </Fragment>
        )
      })}

      <div className="mt-14 grid gap-5 md:grid-cols-[1.3fr_1fr]">
        <section className="card p-6">
          <h2 className="font-display text-2xl">{ct.aboutTitle(name)}</h2>
          <p className="mt-2 text-muted">{fieldBlurb(id, locale)}</p>
          <h3 className="mt-5 font-bold">{ct.careers}</h3>
          <p className="mt-1 text-sm text-muted">{fieldCareers(id, locale).join(' · ')}</p>
          {earnings && (
            <div className="mt-5 text-sm">
              <div className="font-bold">{earnings[0]}</div>
              <div className="text-muted">{earnings[1]}</div>
              <div className="mt-0.5 text-xs text-muted">{earnings[2]}</div>
            </div>
          )}
          <Link href={r.field(id)} className="mt-5 inline-block font-bold text-accent hover:underline">
            {ct.aboutMore(name)} →
          </Link>
        </section>
        {admissions.length > 0 && (
          <section className="card-sm p-6">
            <h2 className="font-display text-2xl">{ct.admissionTitle}</h2>
            <ul className="mt-3 grid gap-3 text-sm">
              {admissions.map(([type, a]) => (
                <li key={type}>
                  <span className="font-bold">{typeLabel(type, cc, lang(locale))}:</span> <span className="text-muted">{a}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="font-display text-3xl">{ct.relatedTitle(inC)}</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((x) => (
              <Link key={x.id} href={r.countryField(cc, x.id)} className="card-sm card-pop flex items-center gap-3 p-4">
                <span>
                  <span className="block font-bold">{fieldName(x.id, locale)}</span>
                  <span className="text-xs text-muted">{ct.programmesShort(fmtNumber(fieldCount(meta, x.id, cc), intl))}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <Cta k={k} title={ct.fieldCtaTitle(name)} />
    </div>
  )
}

/** Title and description of a field page, for its metadata. */
export async function countryFieldText(cc: string, id: string, locale: Locale): Promise<{ title: string; description: string; index: boolean } | null> {
  const ct = catalogueText(locale)
  const [{ meta }, shard] = await Promise.all([getMeta(), getShard(id)])
  if (!FIELD_BY_ID[id]) return null
  const programmes = countryTotals(meta, cc) ? (shard?.programmes ?? []).filter((p) => p.country === cc) : []
  // A link to the official search only: useful, but not a page to index.
  if (!programmes.length && LINK_ONLY[cc]) return { title: ct.fieldH1(fieldName(id, locale), inCountry(cc, locale)), description: ct.linkOnlyMetaDesc(inCountry(cc, locale), LINK_ONLY[cc].name), index: false }
  if (!programmes.length) return null
  const intl = locale
  const name = fieldName(id, locale)
  const inC = inCountry(cc, locale)
  // The title counts degree programmes; continuing education only where a field has nothing else.
  const degrees = programmes.filter((p) => !isContinuing(p.level))
  const counted = degrees.length ? degrees : programmes
  const n = fmtNumber(counted.length, intl)
  const levels = list(
    LEVEL_ORDER.map((l) => [l, counted.filter((p) => p.level === l).length] as [Level, number])
      .filter(([, c]) => c > 0)
      .map(([l, c]) => ct.levelCount(fmtNumber(c, intl), levelLabel(l, locale))),
    intl,
  )
  const institutions = fmtNumber(new Set(counted.map((p) => p.institution)).size, intl)
  return {
    title: ct.fieldMetaTitle(name, inC, n),
    description: LINK_ONLY[cc] ? ct.fieldMetaDescLink(name, inC, n, institutions, levels) : ct.fieldMetaDesc(name, inC, n, institutions, levels, placesOf(counted, locale, 4)),
    // A field with one or two programmes is too thin a page to index.
    index: programmes.length >= 3,
  }
}

/** Title and description of a country page. */
export async function countryText(cc: string, locale: Locale): Promise<{ title: string; description: string; index?: boolean } | null> {
  const ct = catalogueText(locale)
  const { meta } = await getMeta()
  const c = countryTotals(meta, cc)
  const inC = inCountry(cc, locale)
  if (!c && LINK_ONLY[cc]) return { title: ct.h1(inC), description: ct.linkOnlyMetaDesc(inC, LINK_ONLY[cc].name), index: false }
  if (!c) return null
  return { title: ct.metaTitle(inC, fmtNumber(c.programmes, locale)), description: (LINK_ONLY[cc] ? ct.metaDescLink : ct.metaDesc)(inC, fmtNumber(c.programmes, locale), fmtNumber(c.institutions, locale)) }
}
