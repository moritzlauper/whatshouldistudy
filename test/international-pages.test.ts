import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PROGRAMME_COUNTRIES, programmeCountry } from '../lib/programme-countries.ts'
import { FACTS_COUNTRIES } from '../lib/engine/programme-fit.ts'
import { coreName, verifiedProgrammeTitle, STUDY_PATH } from '../lib/page-match.ts'
import { discoverPages, emptyPageIndex, isProgrammeUrl, programmePage, type PageRow } from '../scrapers/lib/programme-pages.ts'
import { programmePageText } from '../scrapers/lib/programme-page-text.ts'

test('only Switzerland supports programme readings', () => {
  assert.deepEqual(FACTS_COUNTRIES, ['CH'])
  assert.equal(programmeCountry(' ch '), 'CH')
  for (const cc of ['AT', 'DE', 'US', 'ALL']) assert.throws(() => programmeCountry(cc))
})

const row = (country = 'US'): PageRow => ({ id: 'abc123', name: "Bachelor's in Computer Science", country, level: 'bachelor', institutionUrl: 'https://example.edu/' })

test('homepages, language landing pages, other institutions and malformed addresses are not programme pages', () => {
  for (const url of ['https://example.edu/', 'https://example.edu/en/', 'https://example.edu/index.html', 'javascript:alert(1)', 'broken']) assert.equal(isProgrammeUrl(url), false)
  assert.equal(isProgrammeUrl('https://elsewhere.edu/course/computing', 'https://example.edu'), false)
  assert.equal(isProgrammeUrl('https://faculty.example.edu/degree/computing', 'https://example.edu'), true)
  assert.equal(programmePage({ ...row(), url: 'https://example.edu/' }), undefined)
})

test('international names and paths preserve Korean text and require positive degree evidence', () => {
  assert.equal(coreName("Bachelor's in Computer Science"), 'computer science')
  assert.equal(coreName('Bachelor of Information Technology'), 'information technology')
  assert.equal(coreName('Bachelor i informatikk'), 'informatikk')
  for (const [name, title] of [
    ['Computer Science', 'Computer Science BSc'], ['Informatikk', 'Bachelor i informatikk'],
    ['Informatica', 'Informatica bachelor'], ['Informatique', 'Licence Informatique'],
    ['Tietojenkäsittelytiede', 'Tietojenkäsittelytiede kandidaatti'], ['컴퓨터공학과', '컴퓨터공학과 학사'],
  ]) assert.equal(verifiedProgrammeTitle({ name, level: 'bachelor' }, title, ''), true, title)
  assert.equal(verifiedProgrammeTitle(row(), 'Computer Science department', ''), false)
  assert.equal(verifiedProgrammeTitle(row(), 'Computer Science MSc', ''), false)
  assert.equal(verifiedProgrammeTitle(row(), 'Computer Science with Mathematics BSc', ''), false)
  assert.equal(verifiedProgrammeTitle(row(), 'Computer Science BS | Example University', ''), true)
  for (const path of ['/courses/computing', '/opleidingen/informatica', '/utdanning/informatikk', '/koulutus/fysiikka', '/학과/컴퓨터공학과']) assert.ok(STUDY_PATH.test(path))
})

test('bounded discovery deduplicates programmes, follows nested sitemaps and reuses verified URLs', async () => {
  const p = row()
  const calls: string[] = []
  const pages: Record<string, string> = {
    'https://example.edu/robots.txt': 'Sitemap: https://example.edu/maps/index.xml',
    'https://example.edu/maps/index.xml': '<sitemapindex><loc>https://example.edu/maps/courses.xml</loc><loc>https://evil.test/maps.xml</loc></sitemapindex>',
    'https://example.edu/maps/courses.xml': '<urlset><loc>https://example.edu/courses/computing</loc><loc>https://evil.test/courses/computing</loc></urlset>',
    'https://example.edu/courses/computing': '<title>Computer Science BSc</title><h1>Computer Science</h1>',
  }
  const index = emptyPageIndex()
  const read = async (url: string) => { calls.push(url); return { status: pages[url] ? 200 : 404, text: pages[url] ?? '' } }
  assert.deepEqual(await discoverPages([p, p], index, { maxHosts: 1, maxPages: 2 }, read), { hosts: 1, found: 1 })
  assert.equal(programmePage(p, index), 'https://example.edu/courses/computing')
  assert.equal(calls.filter((u) => u.endsWith('/courses/computing')).length, 1)
  assert.ok(calls.every((u) => new URL(u).hostname === 'example.edu'))
  assert.deepEqual(await discoverPages([p], index, { maxHosts: 1, maxPages: 2 }, read), { hosts: 0, found: 0 })
  assert.equal(programmePage({ ...p, level: 'master' }, index), undefined)
})

test('discovery rotates institutions, continues bounded page scans and rejects ambiguous pages', async () => {
  const index = emptyPageIndex()
  const p = row()
  const read = async (url: string) => ({ status: 200, text: url.endsWith('/sitemap.xml') ? '<urlset><loc>https://example.edu/courses/1</loc><loc>https://example.edu/courses/2</loc><loc>https://example.edu/courses/3</loc></urlset>' : url.includes('/courses/') ? '<title>Computer Science BSc</title>' : '' })
  assert.equal((await discoverPages([p], index, { maxHosts: 1, maxPages: 2 }, read)).found, 0)
  assert.equal(index.hosts['example.edu'].offset, 2)
  index.hosts['example.edu'].at = '2026-10-13'
  const other = { ...row(), id: 'other', institutionUrl: 'https://other.edu/' }
  await discoverPages([p, other], index, { maxHosts: 1, maxPages: 1 }, async () => ({ status: 404, text: '' }))
  assert.ok(index.hosts['other.edu'])
  assert.equal(index.hosts['example.edu'].at, '2026-10-13')
})

test('discovered pages are checked again, so a redirect to a generic department is refused', async () => {
  const res = await programmePageText('https://example.edu/courses/computing', async () => ({ status: 200, text: '<title>Computer Science department</title><p>General information</p>' }), row())
  assert.equal(res.status, 422)
  assert.equal(res.text, '')
})

test('a thin overview page is read together with the programme page it links to, a full page alone', async () => {
  const overview = '<title>Psychologie | UZH</title><p>Was ist Psychologie? Die Psychologie erforscht das Erleben und Verhalten.</p><a href="https://www.psychologie.uzh.ch/de/studium/bscmsc/bachelor.html">Bachelor Psychologie</a>'
  const institute = `<p>${'Major 120 ECTS und Minor 60 ECTS, Beginn nur im Herbstsemester, Propädeutikum im ersten Jahr. '.repeat(4)}</p>`
  const requested: string[] = []
  const read = (async (url: string) => {
    requested.push(url)
    if (url.includes('psychologie.uzh.ch')) return { status: 200, text: institute }
    return { status: 200, text: url.endsWith('long.html') ? `${overview}<p>${'x '.repeat(2500)}</p>` : overview }
  }) as Parameters<typeof programmePageText>[1]
  const psy = { name: 'Bachelor Psychologie', level: 'bachelor' }
  const thin = await programmePageText('https://www.uzh.ch/de/studies/programs/bachelor/psychology.html', read, undefined, psy)
  assert.match(thin.text, /^Psychologie \| UZH[\s\S]*Was ist Psychologie/)
  assert.match(thin.text, /Linked page of this programme \(https:\/\/www\.psychologie\.uzh\.ch\/de\/studium\/bscmsc\/bachelor\.html\):\nMajor 120 ECTS/)
  assert.equal(requested.length, 2)
  // Without the programme (a page shared by several), or on a full page, nothing else is read.
  requested.length = 0
  assert.doesNotMatch((await programmePageText('https://www.uzh.ch/de/studies/programs/bachelor/psychology.html', read)).text, /Linked page/)
  assert.doesNotMatch((await programmePageText('https://www.uzh.ch/de/studies/programs/bachelor/long.html', read, undefined, psy)).text, /Linked page/)
  assert.equal(requested.length, 2)
  // A linked page that cannot be read leaves the overview's text as it was.
  const failing = (async (url: string) => (url.includes('psychologie.uzh.ch') ? { status: 403, text: '' } : { status: 200, text: overview })) as Parameters<typeof programmePageText>[1]
  assert.equal((await programmePageText('https://www.uzh.ch/de/studies/programs/bachelor/psychology.html', failing, undefined, psy)).text, (await programmePageText('https://www.uzh.ch/de/studies/programs/bachelor/psychology.html', failing)).text)
})
