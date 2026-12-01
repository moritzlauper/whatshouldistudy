import { BASIC_KEYS } from './taxonomy/basic-interests.ts'
import { FIELDS, SUBJECT_KEYS } from './taxonomy/fields.ts'
import { correlation } from './engine/programme-fit.ts'
import { isLikert, scoreBasic, scoreSubjects } from './engine/questionnaire.ts'
import type { QuestionnaireAnswers, Results } from './engine/types.ts'
import { studyAxes, WEIGHTS } from './study-groups.ts'
import type { Weight } from './study-groups.ts'

/** Duplicating one block gives its dimensions double weight in the joint Pearson correlation.
 * Missing subjects are omitted on both sides, as in the production score. */
export function comparisonRanks(answers: QuestionnaireAnswers, weight: Weight | 'current'): string[] {
  const basic = scoreBasic(answers), schoolScores = scoreSubjects(answers)
  if (!basic) return []
  const subjects = SUBJECT_KEYS.filter(k => schoolScores[k] !== undefined)
  const activities = weight === 'activities2' ? [...BASIC_KEYS,...BASIC_KEYS] : BASIC_KEYS
  const school = weight === 'subjects2' ? [...subjects,...subjects] : subjects
  const person = [...activities.map(k => basic[k]!), ...school.map(k => schoolScores[k]!)]
  return FIELDS.map(f => ({
    id: f.id, fit: (1+correlation(person, [...activities.map(k => f.basic[k]), ...school.map(k => f.subjectLevel[k])]))/2,
  })).sort((a,b) => b.fit - a.fit).map(f => f.id)
}

function peak(scores: Record<string,number | undefined>): string {
  const values = Object.entries(scores).filter((entry): entry is [string,number] => Number.isFinite(entry[1]))
  const max = Math.max(...values.map(([,score]) => score))
  const leaders = values.filter(([,score]) => score === max)
  return leaders.length === 1 ? leaders[0][0] : 'multiple'
}

export function comparisonGroups(answers: QuestionnaireAnswers, results: Results, preference: string | undefined, random = Math.random): string[][] {
  const q = results.quality
  if (!q?.questionnaireLed || !results.basic) return [['quality','incomplete']]
  if (q.flat || q.careless) return [['quality',q.flat ? 'flat' : 'careless']]
  const current = results.fields.map(f => f.id)
  const first = current[0]
  if (!studyAxes[first]) return []
  const basic = results.basic, subjects = results.subjects ?? {}
  const events = [['quality','eligible'], ['peak',first,peak(basic),peak(subjects)]]
  const controls = FIELDS.filter(f => f.id !== first)
  for (const [role, field] of [['winner',first],['control',controls[Math.floor(random()*controls.length)].id]]) {
    const axes = studyAxes[field]
    const subject = subjects[axes.subject]
    events.push(['signature',role,field,basic[axes.activity]! >= 0.75 ? 'high' : 'lower',
      subject === undefined ? 'missing' : subject >= 0.75 ? 'high' : 'lower'])
  }
  for (const weight of WEIGHTS) {
    const ranked = comparisonRanks(answers,weight)
    events.push(['switch',weight,first,ranked[0],String(ranked.slice(0,3).filter(id => current.slice(0,3).includes(id)).length)])
    if (preference && Object.hasOwn(studyAxes,preference)) {
      for (const n of [1,3]) {
        const oldHit = current.slice(0,n).includes(preference), newHit = ranked.slice(0,n).includes(preference)
        events.push(['criterion',weight,'top'+n,oldHit && newHit ? 'both' : oldHit ? 'current' : newHit ? 'alternative' : 'neither',first])
      }
    }
  }
  // Select scale and arm independently of answers. All four arms use the same
  // complete-scale inclusion condition. Only ONE marginal bin ever leaves the browser.
  const scale = BASIC_KEYS[Math.floor(random()*BASIC_KEYS.length)]
  const items = [1,2,3].map(i => answers.interests?.[scale+i])
  if (items.every(isLikert)) {
    const arm = Math.floor(random()*4)
    events.push(['moment',scale,arm === 3 ? 'sum' : String(arm+1),
      String(arm === 3 ? items.reduce((total,v) => total+v,0) : items[arm])])
  }
  return events
}
