import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { score } from '../lib/engine/scoring.ts'
import { ASKED_SUBJECTS, INTEREST_LIST } from '../lib/engine/questionnaire.ts'
import { questionnaireCase, validCase } from '../lib/questionnaire-case.ts'
import { impressionCounters, narrowingPrefs, validImpressions } from '../lib/programme-impressions.ts'
import type { CatalogueEntry } from '../lib/programmes.ts'

const answers = {
  order: 42,
  interests: Object.fromEntries(INTEREST_LIST.map((item,i) => [item.id, 1 + i%5])),
  subjects: Object.fromEntries(ASKED_SUBJECTS.slice(0,10).map(id => [id,{ enjoy: 4 }])),
}
const result = score({ answers, summaries: [] })
const snapshot = questionnaireCase(answers,result,'de-CH',[],result)

test('case links all submitted item ratings, missing subjects and the actual field scores; private state is excluded', () => {
  assert.ok(validCase(snapshot))
  assert.equal(Object.keys(snapshot.interests).length,47)
  assert.equal(Object.keys(snapshot.subjects).length,10)
  assert.deepEqual(snapshot.fields.map(f => [f.id,f.score]),result.fields.map(f => [f.id,f.score]))
  const dirty = { ...answers, email: 'private', interests: { ...answers.interests, private: 5 } }
  assert.deepEqual(questionnaireCase(dirty,result,'de-CH',[],result),snapshot)
  assert.equal(questionnaireCase({ ...answers, grades: { scale: 'ch', math: 'strong' } },result,'de-CH',[],result).grades, null, 'old browser grades are not contributed again')
  assert.ok(!('order' in snapshot))
  for (const bad of [{ token: 'private' }, { interests: { unknown: 3 } }, { grades: { scale:'constructor', math:'strong' } },
    { fields: snapshot.fields.slice(1) }, { fields: snapshot.fields.map(f=>({ ...f, evidence:'private' })) }, { filters: ['secret'] }]) {
    assert.equal(validCase({ ...snapshot,...bad }),false)
  }
})

test('programme rows join catalogue names and degrees to the displayed absolute ranks', () => {
  const v = { version:2 as const, site:'ch', country:'CH', basis:'both', code:'SEI', placement:'explorer' as const, items:[{ id:'one',rank:11 },{ id:'two',rank:12 },{ id:'three',rank:13 }] }
  assert.ok(validImpressions(v))
  assert.equal(validImpressions({ ...v, version: undefined }),false,'browsers with the earlier counting method are refused')
  assert.equal(validImpressions({ ...v, items: [v.items[0],v.items[0]] }),false)
  assert.equal(validImpressions({ ...v, code:'private' }),false)
  const entries = ['one','two','three'].map((id,i)=>({ id, name: 'Course ' + i, institution:'University', level:['master','mas','bachelor'][i], fields:[], languages:[] })) as CatalogueEntry[]
  assert.deepEqual(impressionCounters(v,entries).map(k=>JSON.parse(k)).map(r=>[r.code,r.rank,r.level,r.name,r.institution]),
    [['SEI',11,'master','Course 0','University'],['SEI',13,'bachelor','Course 2','University']])
  assert.ok(impressionCounters(v,entries).every(k=>JSON.parse(k).v===2))
  assert.equal(narrowingPrefs({ level:'bachelor', countries:['CH'], maxTuitionEur:0, origin:'ch', englishOnly:false }),false)
  assert.equal(narrowingPrefs({ level:'bachelor', countries:['CH'], maxTuitionEur:0, origin:'ch', englishOnly:false, institutionType:'fh' }),true)
})

test('retired case API refuses all new writes and restricts previous voluntary exports', () => {
  const code = `
    import { registerHooks } from 'node:module';
    import { pathToFileURL } from 'node:url';
    import assert from 'node:assert/strict';
    const root = pathToFileURL(process.cwd() + '/');
    registerHooks({ resolve(s,c,next) { return next(s.startsWith('@/') ? new URL(s.slice(2),root).href : s,c) } });
    const {POST,GET} = await import('./app/api/questionnaire-cases/route.ts');
    const data = JSON.parse(process.env.MOCK_SNAPSHOT);
    const month = new Date().toISOString().slice(0,7);
    const ticket = month + ':' + crypto.randomUUID();
    const url = 'https://test.invalid/api/questionnaire-cases?month='+month;
    const post = (body) => POST(new Request(url,{ method:'POST', headers:{'content-type':'application/json'},body:JSON.stringify(body) }));
    const read = () => GET(new Request(url,{headers:{authorization:'Bearer case-test'}}));
    const commands=[];
    globalThis.fetch=async (url,options)=>{ const c=JSON.parse(options.body);commands.push(c);return Response.json({result:c[0]==='HSCAN' ? ['0',[ticket.slice(8),JSON.stringify(data)]] : 1}) };
    assert.equal((await GET(new Request(url))).status,401);
    assert.equal((await post({ticket,data})).status,410);
    assert.equal((await post({consent:true,ticket,data})).status,410);
    assert.equal(commands.length,0);
    const page=await read(); assert.equal(page.headers.get('cache-control'),'private, no-store');
    assert.deepEqual((await page.json()).cases,[{id:ticket.slice(8),...data}]);
    globalThis.fetch=async()=>{throw Error('secret')};
    assert.equal((await post({consent:true,ticket,data})).status,410);
    assert.equal((await read()).status,503);
  `
  const child = spawnSync(process.execPath,['--conditions=react-server','--input-type=module','-e',code], {
    encoding:'utf8',env:{ ...process.env, MOCK_SNAPSHOT:JSON.stringify(snapshot), NEXT_PUBLIC_USAGE_STATS:'1', USAGE_ADMIN_TOKEN:'case-test', USAGE_KV_REST_API_URL:'https://test.invalid', USAGE_KV_REST_API_TOKEN:'test' },
  })
  assert.equal(child.status,0,child.stderr)
})
