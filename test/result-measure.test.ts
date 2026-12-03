import { test } from 'node:test'
import assert from 'node:assert/strict'

// Own file: the counters read NEXT_PUBLIC_USAGE_STATS when their module loads.
test('the same result shown again in one tab is counted once', async () => {
  process.env.NEXT_PUBLIC_USAGE_STATS = '1'
  const bodies: Array<{ event: string; profile?: { code: string; fields: string[] } }> = []
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    bodies.push(JSON.parse(String(init?.body)))
    return new Response(null, { status: 204 })
  }) as typeof fetch
  const { measureResultShown } = await import('../lib/product-measure.ts')
  const results = {
    riasec: { profile: [0.1, 0.9, 0.7, 0.6, 0.2, 0.1], code: 'IAS', from: ['questionnaire'] },
    sources: [],
    quality: { flat: false, careless: false, topTie: false, differentiation: 0.6, elevation: 0.4, questionnaireLed: true },
    fields: [{ id: 'chemistry' }, { id: 'biology' }, { id: 'molecular-biology' }],
  } as unknown as Parameters<typeof measureResultShown>[0]

  measureResultShown(results)
  // Recalculated on the next visit to the result page: a new object with the same content.
  measureResultShown({ ...results, fields: [...results.fields] })
  assert.equal(bodies.length, 1)

  // Edited answers that change the first fields are a new result.
  measureResultShown({ ...results, fields: [{ id: 'biology' }, { id: 'chemistry' }, { id: 'medicine' }] } as typeof results)
  assert.deepEqual(bodies.map(b => b.profile?.fields[0]), ['chemistry', 'biology'])
  assert.ok(bodies.every(b => b.event === 'result' && b.profile?.code === 'IAS'))
})
