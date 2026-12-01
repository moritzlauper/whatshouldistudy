// Reproducible sensitivity checks with synthetic responses only.
import { INTEREST_ITEMS, ASKED_SUBJECTS } from '../lib/engine/questionnaire.ts'
import { score } from '../lib/engine/scoring.ts'
import { comparisonRanks } from '../lib/study-comparison.ts'
import { WEIGHTS } from '../lib/study-groups.ts'

let seed = 20261201
function rating() {
  seed = (Math.imul(seed,1664525)+1013904223) >>> 0
  return 1+Math.floor(5*seed/4294967296)
}
const changed = { activities2:0,subjects2:0 }
const overlap = { activities2:[0,0,0,0],subjects2:[0,0,0,0] }
let eligible = 0
for (let run=1; run<=3000; run++) {
  const interests = Object.fromEntries(INTEREST_ITEMS.map(i => [i.id,rating()]))
  const subjects = Object.fromEntries(ASKED_SUBJECTS.map(k => [k,{ enjoy:rating() }]))
  const answers = { order:run,interests:{...interests,chk:2,chk2:4},subjects }
  const results = score({ summaries:[],answers })
  if (results.quality?.flat || results.quality?.careless) continue
  eligible++
  const current = results.fields.map(f => f.id)
  if (current[0] !== comparisonRanks(answers,'current')[0]) throw new Error('Current model disagrees with live score')
  for (const v of WEIGHTS) {
    const ranked = comparisonRanks(answers,v)
    if (ranked[0] !== current[0]) changed[v]++
    overlap[v][ranked.slice(0,3).filter(f => current.slice(0,3).includes(f)).length]++
  }
}
console.log(JSON.stringify({ synthetic:3000,eligible,changed,topThreeOverlap:overlap },null,2))
