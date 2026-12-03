import { withBase } from './site.ts'
import { USAGE_STATS } from './usage-stats.ts'
import { usageOptedOut } from './usage-optout.ts'
import type { SiteId } from './site/config.ts'
import type { QuestionnaireAnswers, Results } from './engine/types.ts'
import { STUDY_VERSION } from './study-groups.ts'
import { comparisonGroups } from './study-comparison.ts'

// In-memory state only. A checkout return, a shared link or a page reload does
// not create a second paired observation. Separate site mounts can share a tab.
const edited = new Map<SiteId, { order?: number; preference?: string }>()

export function studyEdit(site: SiteId, answers: QuestionnaireAnswers, preference?: string) {
  if (USAGE_STATS && !usageOptedOut()) edited.set(site, { order: answers.order, preference })
}
export function setStudyPreference(site: SiteId, field: string) {
  const current = edited.get(site)
  if (current) current.preference = field
}
export function sendStudyGroup(site: SiteId, group: string[]) {
  if (!USAGE_STATS || usageOptedOut()) return
  void fetch(withBase('/api/study-groups'), { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
    redirect: 'error', keepalive: true, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ version: STUDY_VERSION, site, group }),
  }).catch(() => {})
}
export function measureEditedResult(site: SiteId, answers: QuestionnaireAnswers, results: Results) {
  const draft = edited.get(site)
  edited.delete(site)
  if (!draft || draft.order !== answers.order) return
  for (const group of comparisonGroups(answers,results,draft.preference)) sendStudyGroup(site,group)
}
