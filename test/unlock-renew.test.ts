import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

const hooks = `
  import assert from 'node:assert/strict';
  import { registerHooks } from 'node:module';
  import { pathToFileURL } from 'node:url';
  const root = pathToFileURL(process.cwd() + '/');
  registerHooks({ resolve(specifier, context, next) {
    if (specifier.startsWith('@/')) return next(new URL(specifier.slice(2), root).href, context);
    return next(specifier === 'next/server' ? 'next/server.js' : specifier, context);
  } });
`

function run(code: string, conditions: string[]) {
  const result = spawnSync(process.execPath, [...conditions, '--input-type=module', '-e', hooks + code], {
    encoding: 'utf8',
    env: { ...process.env, STRIPE_SECRET_KEY: 'sk_test_mock', WSIS_TOKEN_SECRET: 'test-only', WSIS_FREE_UNLOCK: '', NEXT_PUBLIC_BASE_PATH: '' },
  })
  assert.equal(result.status, 0, result.stderr)
}

test('a renewed token needs a paid Stripe session, counts no sale and returns no price', () => {
  run(`
    const { GET } = await import('./app/api/unlock/route.ts');
    const { verifyToken } = await import('./lib/server/token.ts');
    let asked;
    globalThis.fetch = async (url) => {
      asked = new URL(url).pathname;
      return { ok: true, json: async () => ({ payment_status: 'paid', amount_total: 1900, currency: 'chf' }) };
    };
    // Counting a sale goes through after(), which throws outside a request: a 200 here means nothing was counted.
    const res = await GET(new Request('https://preview.example/api/unlock?session_id=cs_live_a1B2&renew=1'));
    assert.equal(res.status, 200);
    const j = await res.json();
    assert.equal(asked, '/v1/checkout/sessions/cs_live_a1B2');
    assert.equal(j.price, undefined);
    assert.equal(verifyToken(j.token)?.sid, 'cs_live_a1B2');

    globalThis.fetch = async () => ({ ok: true, json: async () => ({ payment_status: 'unpaid' }) });
    assert.equal((await GET(new Request('https://preview.example/api/unlock?session_id=cs_live_a1B2&renew=1'))).status, 402);
    assert.equal((await GET(new Request('https://preview.example/api/unlock?session_id=org:sub_1&renew=1'))).status, 400);
  `, ['--conditions=react-server'])
})

test('the browser renews only tokens of a Stripe session, not organisation or free ones', () => {
  run(`
    const { tokenSession } = await import('./lib/unlock-renew.ts');
    const token = (sid) => Buffer.from(JSON.stringify({ v: 1, sid, exp: 1 })).toString('base64url') + '.signature';
    assert.equal(tokenSession(token('cs_live_a1B2')), 'cs_live_a1B2');
    assert.equal(tokenSession(token('cs_test_x')), 'cs_test_x');
    assert.equal(tokenSession(token('org:sub_123')), null);
    assert.equal(tokenSession(token('free')), null);
    assert.equal(tokenSession('kaputt'), null);
  `, [])
})
