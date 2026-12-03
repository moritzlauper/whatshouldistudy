import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { score } from '../lib/engine/scoring.ts'
import { ASKED_SUBJECTS, INTEREST_ITEMS } from '../lib/engine/questionnaire.ts'
import { comparisonGroups, comparisonRanks } from '../lib/study-comparison.ts'
import { groupedReport, studyCells, WEIGHTS } from '../lib/study-groups.ts'
import { ActiveVisit } from '../lib/study-visit.ts'
import { dashboardHtml, studySections } from '../scripts/study-dashboard.ts'

function form(act: string[], sub: string[], missing = 0) {
  const activities = Object.fromEntries(INTEREST_ITEMS.map(i => [i.id,act.includes(i.key) ? 5 : Number(i.id.slice(-1))+1]))
  return { order:42, interests:{ ...activities,chk:2,chk2:4 }, subjects:Object.fromEntries(ASKED_SUBJECTS.slice(missing).map(k => [k,{ enjoy:sub.includes(k) ? 5 : 3 }])) }
}

test('paired ranks use the live unfiltered baseline on the same responses and valid closed categories', () => {
  for (const [act,sub,missing] of [
    [['teaching','counseling'],['social','hist'],0], [['engineering'],['math','phys'],0],
    [['socialScience'],['lang','social'],3], [['media','design'],['art','music'],1],
  ] as [string[],string[],number][]) {
    const answers = form(act,sub,missing), result = score({answers,summaries:[]})
    const rank = result.fields.map(f => f.id)
    assert.deepEqual(comparisonRanks(answers,'current'),rank)
    const preference = comparisonRanks(answers,'activities2')[0]
    const events = comparisonGroups(answers,result,preference,() => 0.3)
    assert.ok(events.every(e => studyCells(e)?.length))
    assert.equal(events.filter(e=>e[0]==='moment').length,1)
    assert.equal(events.filter(e=>e[0]==='signature').length,2)
    for (const v of WEIGHTS) {
      const next = comparisonRanks(answers,v)
      assert.deepEqual(events.find(e=>e[0]==='switch' && e[1]===v),['switch',v,rank[0],next[0],String(next.slice(0,3).filter(f=>rank.slice(0,3).includes(f)).length)])
    }
    assert.ok(events.some(e=>e[0]==='criterion' && e[1]==='activities2' && e[2]==='top1' && e[3]===(preference===rank[0]?'both':'alternative')))
    assert.deepEqual(result.fields.map(f => f.id),rank)
  }
  const a=form(['teaching','counseling'],['social','hist']), r=score({answers:a,summaries:[]})
  assert.equal(r.fields[0].id,'religious-studies')
  assert.equal(comparisonRanks(a,'activities2')[0],'education')
  assert.equal(comparisonGroups(a,r,undefined).some(e=>e[0]==='criterion'),false)
  assert.deepEqual(comparisonGroups(a,{...r,quality:{...r.quality!,careless:true}},undefined),[['quality','careless']])
})

test('counters and private report suppress sparse bins; thresholds ignore CLI min and never expose item histograms', () => {
  assert.equal(studyCells(['peak','sociology','socialScience','secret']),null)
  assert.equal(studyCells(['switch','activities2','constructor','sociology','3']),null)
  assert.equal(studyCells(['moment','finance','sum','4.0']),null)
  const counts: Record<string,number> = {}
  for (const k of studyCells(['peak','sociology','socialScience','lang'])!) counts[k] = 12
  counts['switch|activities2|sociology|education'] = 4
  for (const arm of ['1','2','3','sum']) {
    const factor = arm === 'sum' ? 3 : 1
    counts['moment|finance|'+arm+'|'+factor] = 15
    counts['moment|finance|'+arm+'|'+(factor*5)] = 15
  }
  const report=groupedReport('ch',counts)
  assert.equal(report.counts.total,10)
  assert.equal(Object.keys(report.counts).some(k=>/moment|switch/.test(k)),false)
  assert.deepEqual(report.reliability,[{scale:'finance',sampleMin:30,alpha:1}])
  assert.ok(studySections(report).some(s => s.rows.some(r => r.field==='sociology')))
  assert.match(dashboardHtml('2026-12',report),/10–14/)
  assert.doesNotMatch(dashboardHtml('2026-12',report),/https?:\/\/|moment\||Bearer/)
  counts['moment|finance|sum|15'] = 14
  assert.deepEqual(groupedReport('ch',counts).reliability,[])
})

test('active time caps idle gaps, buckets progress and emits once per segment with an answer change', () => {
  const v=new ActiveVisit()
  assert.equal(v.finish(1,0),null)
  v.interact(0); v.edit(); v.interact(600_000)
  assert.deepEqual(v.finish(612_000,61),['answering','61','1–<3'])
  assert.equal(v.finish(630_000,61),null)
  v.interact(800_000); v.edit()
  assert.deepEqual(v.finish(801_000,31),['answering','30–44','<1'])
  // Clicking through a finished questionnaire to the result is not a segment.
  v.interact(900_000)
  assert.equal(v.finish(901_000,61),null)
  // An edit without a preceding interaction does not carry into the next segment.
  v.edit(); v.interact(950_000)
  assert.equal(v.finish(951_000,61),null)
  assert.deepEqual(studyCells(['answering','61','<1']),['answering|61|<1'])
  assert.equal(studyCells(['visit','61','<1']),null)
})

test('write endpoint accepts only a single enumerated category; monthly API requires owner and suppresses small cells', () => {
  const result = spawnSync(process.execPath,['--conditions=react-server','--input-type=module','-e',`
    import {registerHooks} from 'node:module'; import {pathToFileURL} from 'node:url'; import assert from 'node:assert/strict';
    const root=pathToFileURL(process.cwd()+'/');registerHooks({resolve(s,c,n){return n(s.startsWith('@/')?new URL(s.slice(2),root).href:s==='next/server'?'next/server.js':s,c)}});
    const {POST}=await import('./app/api/study-groups/route.ts'), {GET}=await import('./app/api/usage/route.ts');
    const {STUDY_VERSION:version}=await import('./lib/study-groups.ts');
    const calls=[];globalThis.fetch=async(_,opts)=>{const c=JSON.parse(opts.body);calls.push(c);return Response.json({result:c[0]==='EVAL'?1:c[1].includes('wsis:study')?['total','13','winner|sociology','3']:[]})};
    const site='ch', group=['peak','sociology','socialScience','lang'];const url='https://local.invalid/api/usage?month=2026-12&studySite=ch';
    const post=(data,headers={})=>POST(new Request(url,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(data)}));
    for(const data of [{site,version,group,token:'x'},{site,version,group:[...group,'x']},{site,version,group:'x'.repeat(650)},{site,version:'old',group},{site:'x',version,group}])assert.equal((await post(data)).status,400);
    assert.equal((await post({site,version,group},{'sec-fetch-site':'cross-site'})).status,403);
    assert.equal((await GET(new Request(url))).status,401);assert.equal(calls.length,0);
    assert.equal((await post({site,version,group})).status,204);
    assert.equal(calls.length,1);assert.equal(calls[0][2],1);assert.ok(calls[0][1].includes('EXPIREAT'));assert.ok(calls[0][3].endsWith(':'+site+':'+new Date().toISOString().slice(0,7)));
    const response=await GET(new Request(url,{headers:{authorization:'Bearer test-owner'}}));assert.equal(response.status,200);
    assert.deepEqual((await response.json()).study.counts,{total:10});
    globalThis.fetch=async()=>{throw Error('private')};assert.equal((await post({site,version,group})).status,503);
  `],{encoding:'utf8',env:{...process.env,NEXT_PUBLIC_USAGE_STATS:'1',USAGE_ADMIN_TOKEN:'test-owner',USAGE_KV_REST_API_URL:'https://store.invalid',USAGE_KV_REST_API_TOKEN:'test'}})
  assert.equal(result.status,0,result.stderr)
})
