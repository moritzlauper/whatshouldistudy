import { pageText } from '../../lib/official-facts.ts'
import { fetchSite } from './site-fetch.ts'
import { headingsOf, programmeLink, verifiedProgrammeTitle } from '../../lib/page-match.ts'

/** Below this many characters of text an official page is an overview, and the programme's own page it links to is read too. */
export const THIN_PAGE = 4000

/**
 * The text of a programme's official page. Studyinfo's HTML is a JS shell: the same public education record is read
 * instead. A short overview page that links to the programme's own page on the same site (UZH: uzh.ch/studies to the
 * institute) gets that page's text appended, when `programme` names the one programme the page is read for.
 */
export async function programmePageText(url: string, read: typeof fetchSite = fetchSite, discovered?: { name: string; level: string }, programme?: { name: string; level: string }): Promise<{ status: number; text: string }> {
  const res = await read(url, 15_000)
  if (res.status === 200 && discovered) {
    const { title, heading } = headingsOf(res.text)
    if (!verifiedProgrammeTitle(discovered, title, heading)) return { status: 422, text: '' }
  }
  if (res.status !== 200) return { status: res.status, text: '' }
  const text = pageText(res.text)
  const link = programme && text.length < THIN_PAGE ? programmeLink(res.text, res.url ?? url, programme) : null
  if (!link) return { status: 200, text }
  const more = await read(link, 15_000)
  const extra = more.status === 200 ? pageText(more.text) : ''
  return { status: 200, text: extra.length >= 200 ? `${text}\n\nLinked page of this programme (${link}):\n${extra}` : text }
}
