import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { after, before, test } from 'node:test'
import { kettle, script } from './helpers.ts'

const sentence = 'A filled kettle waits until you call `boil()`.'

const pages: Record<string, string> = {
  '/present': `# Kettle\n\n${sentence}\n`,
  '/rewrapped': '# Kettle\n\nA filled kettle   waits\nuntil you\n  call `boil()`.\n',
  '/changed': '# Kettle\n\nA filled kettle starts by itself.\n',
}

const server = createServer((request, response) => {
  if (request.url === '/broken') return void response.writeHead(500).end()
  const page = pages[request.url ?? '']
  if (page === undefined) return void response.writeHead(404).end('gone')
  response.end(page)
})
let base = ''

before(async () => {
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  base = `http://127.0.0.1:${address.port}`
})
after(() => server.close())

const fixed = { state: 'fixed', fixedBy: 'https://example.test/pull/1' }

async function check(path: string, fields: Record<string, unknown> = {}) {
  return script('check.ts', [await kettle({ source: base + path, ...fields })])
}

test('a sentence that is still there', async () => {
  const ran = await check('/present')
  assert.equal(ran.out, 'kettle: still in the docs\n')
  assert.equal(ran.code, 0)
})

test('line breaks and spaces do not count', async () => {
  const ran = await check('/rewrapped')
  assert.equal(ran.out, 'kettle: still in the docs\n')
  assert.equal(ran.code, 0)
})

test('a sentence that has gone', async () => {
  const ran = await check('/changed')
  assert.equal(ran.out, 'kettle: gone since your last check, look at it\n')
  assert.equal(ran.code, 1)
})

test('a fixed entry whose sentence stayed away', async () => {
  const ran = await check('/changed', fixed)
  assert.equal(ran.out, 'kettle: fixed, the sentence is not in the docs\n')
  assert.equal(ran.code, 0)
})

test('a fixed entry whose sentence came back', async () => {
  const ran = await check('/present', fixed)
  assert.equal(ran.out, 'kettle: marked as fixed, but the sentence is in the docs, look at it\n')
  assert.equal(ran.code, 1)
})

test('a page that has moved is not called gone', async () => {
  const ran = await check('/nowhere')
  assert.equal(ran.out, 'kettle: the page has moved (404), look at it\n')
  assert.equal(ran.code, 1)
})

test('a fixed entry whose page has moved says so and passes', async () => {
  const ran = await check('/nowhere', fixed)
  assert.equal(ran.out, 'kettle: the page has moved (404)\n')
  assert.equal(ran.code, 0)
})

test('a page that cannot be fetched is its own exit code', async () => {
  const ran = await check('/broken')
  assert.equal(ran.out, 'kettle: could not fetch the page (HTTP 500)\n')
  assert.equal(ran.code, 2)
})

test('a server that does not answer is reported, not thrown', async () => {
  const ran = await script('check.ts', [await kettle({ source: 'http://127.0.0.1:1/page' })])
  assert.match(ran.out, /^kettle: could not fetch the page \(.+\)\n$/)
  assert.equal(ran.code, 2)
})

test('checks every folder given and keeps the worst exit code', async () => {
  const one = await kettle({ source: base + '/changed' }, 'one')
  const two = await kettle({ source: base + '/broken' }, 'two')
  const three = await kettle({ source: base + '/present' }, 'three')
  const ran = await script('check.ts', [one, two, three])
  assert.deepEqual(ran.out.trimEnd().split('\n'), [
    'one: gone since your last check, look at it',
    'two: could not fetch the page (HTTP 500)',
    'three: still in the docs',
  ])
  assert.equal(ran.code, 2)
})

test('a broken entry is named', async () => {
  const ran = await script('check.ts', [await kettle({ state: 'open' })])
  assert.match(ran.err, /kettle: entry\.json: "state"/)
  assert.equal(ran.code, 2)
})
