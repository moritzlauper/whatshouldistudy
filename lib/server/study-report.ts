import 'server-only'
import { redis } from './usage.ts'
import { groupedReport, STUDY_VERSION } from '../study-groups.ts'
import type { SiteId } from '../site/config.ts'

export const studyKey = (month: string, site: SiteId) => ['wsis:study',STUDY_VERSION,site,month].join(':')
export async function readStudyReport(month: string, site: SiteId) {
  const fields = await redis(['HGETALL',studyKey(month,site)]) as string[]
  const raw: Record<string,number> = {}
  for (let i=0; i<fields.length; i+=2) raw[fields[i]] = Number(fields[i+1])
  return groupedReport(site,raw)
}
