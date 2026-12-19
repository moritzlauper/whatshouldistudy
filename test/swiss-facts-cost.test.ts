import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

test('Swiss facts preview, budget, shared page input and resumption use only the expected model calls', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'swiss-facts-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'programmes'))
  const row = { name: 'Bachelor Musik', level: 'bachelor', institution: 'Test', country: 'CH', url: 'https://example.ch/studium/musik' }
  const rows = ['musik-1', 'musik-2'].map(id => ({ ...row, id }))
  writeFileSync(join(dir, 'programmes', 'music.json'), JSON.stringify({ programmes: rows }))
  const output = join(dir, 'readings.json')
  const mock = join(dir, 'transport.mjs')
  writeFileSync(mock, `
    import assert from 'node:assert/strict'
    const passage = 'Swiss programme evidence '.repeat(20)
    globalThis.fetch = async (url, opts) => {
      if (url === 'https://example.ch/robots.txt') return new Response('')
      if (url === 'https://example.ch/studium/musik') return new Response('<p>' + passage + '</p>')
      assert.equal(url, 'https://api.anthropic.com/v1/messages')
      console.log('MODEL_REQUEST')
      if (process.env.READER_FAILURE === 'yes') throw new Error('Simulated failure')
      const input = JSON.parse(opts.body).messages[0].content
      assert.equal(input.split('Swiss programme evidence').length - 1, 20)
      assert.ok(input.includes('id="musik-1"') && input.includes('id="musik-2"'))
      const programmes = ['musik-1', 'musik-2'].map(id => ({ id, enough_info: false }))
      return Response.json({ content: [{ type: 'text', text: JSON.stringify({ programmes }) }], stop_reason: 'end_turn', usage: { input_tokens: 300, output_tokens: 50 } })
    }
  `)
  function run(args: string[], expectCalls: number, failure = false) {
    const res = spawnSync(process.execPath, ['--import', mock, 'scrapers/programme-facts.ts', '--data', dir, '--out', output, ...args], {
      encoding: 'utf8', env: { ...process.env, ANTHROPIC_API_KEY: args.length ? 'fixture' : '', READER_FAILURE: failure ? 'yes' : '' },
    })
    assert.equal(res.status, failure ? 1 : 0, res.stderr || res.stdout)
    assert.equal(res.stdout.split('MODEL_REQUEST').length - 1, expectCalls, res.stdout)
    return res.stdout
  }
  assert.match(run([], 0), /2 readings due/)
  assert.equal(existsSync(output), false)
  run(['--max-usd', '0.001'], 0)
  run(['--max-usd', '0.50'], 1)
  const saved = JSON.parse(readFileSync(output, 'utf8')).programmes
  assert.deepEqual(Object.keys(saved).sort(), ['musik-1', 'musik-2'])
  assert.match(run(['--max-usd', '0.50'], 0), /2 pages unchanged/)
  run(['--max-usd', '0.50', '--reread'], 1, true)
  assert.deepEqual(JSON.parse(readFileSync(output, 'utf8')).programmes, saved)
})
