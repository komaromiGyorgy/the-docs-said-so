import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { delimiter, join, relative } from 'node:path'
import { test } from 'node:test'
import { kettle, root, scratch, script } from './helpers.ts'

async function ask(folder: string, args: string[], fake: Record<string, string> = {}) {
  const log = join(await scratch(), 'calls.jsonl')
  const env = {
    ...process.env,
    PATH: [join(root, 'test', 'fixtures', 'bin'), process.env.PATH].join(delimiter),
    FAKE_LOG: log,
    ...fake,
  }
  const ran = await script('ask.ts', [folder, ...args], env)
  const calls = (await readFile(log, 'utf8').catch(() => '')).split('\n').filter(Boolean).map((line) => JSON.parse(line))
  const answers = JSON.parse(await readFile(join(folder, 'answers.json'), 'utf8'))
  return { ...ran, calls, answers }
}

const today = new Date().toISOString().slice(0, 10)

test('asks each model without the page, with it, and with it corrected, and stores every answer', async () => {
  const ran = await ask(await kettle(), ['--runs', '2', '--models', 'haiku,opus'])
  assert.equal(ran.code, 0, ran.err)
  assert.equal(ran.calls.length, 12)
  assert.deepEqual(ran.answers.map((row: any) => [row.model, row.page, row.run, row.right]), [
    ['claude-haiku-9-9', 'no page', 1, true],
    ['claude-haiku-9-9', 'no page', 2, true],
    ['claude-haiku-9-9', 'as it is', 1, false],
    ['claude-haiku-9-9', 'as it is', 2, false],
    ['claude-haiku-9-9', 'corrected', 1, true],
    ['claude-haiku-9-9', 'corrected', 2, true],
    ['claude-opus-9-9', 'no page', 1, true],
    ['claude-opus-9-9', 'no page', 2, true],
    ['claude-opus-9-9', 'as it is', 1, false],
    ['claude-opus-9-9', 'as it is', 2, false],
    ['claude-opus-9-9', 'corrected', 1, true],
    ['claude-opus-9-9', 'corrected', 2, true],
  ])
  assert.equal(ran.answers[0].answer, 'Yes, as far as I remember.')
  assert.equal(ran.answers[2].answer, 'No, it waits for you.')
  assert.equal(ran.answers[0].date, today)
  assert.match(ran.out, /claude-haiku-9-9, no page: 2 of 2 right/)
  assert.match(ran.out, /claude-haiku-9-9, page as it is: 0 of 2 right/)
  assert.match(ran.out, /claude-opus-9-9, page corrected: 2 of 2 right/)
})

test('ten runs and three models unless told otherwise', async () => {
  const ran = await ask(await kettle(), [])
  assert.equal(ran.calls.length, 90)
  assert.deepEqual([...new Set(ran.calls.map((call: any) => call.args[call.args.indexOf('--model') + 1]))], ['haiku', 'sonnet', 'opus'])
})

test('calls claude without tools, settings or memory, one call at a time', async () => {
  const folder = await kettle()
  const ran = await ask(folder, ['--runs', '1', '--models', 'haiku'])
  const [alone, first, second] = ran.calls
  const systemOf = (call: any): string => call.args[call.args.indexOf('--system-prompt') + 1]
  const system = systemOf(first)
  assert.ok(system.length > 0 && !system.includes('\n'))
  assert.deepEqual(first.args, [
    '-p',
    '--model', 'haiku',
    '--tools', '',
    '--strict-mcp-config',
    '--disable-slash-commands',
    '--setting-sources', '',
    '--no-session-persistence',
    '--output-format', 'json',
    '--system-prompt', system,
  ])
  assert.ok(ran.calls.every((call: any) => call.alone))
  assert.equal(first.memory, '1')
  assert.equal(first.instructions, '1')
  assert.deepEqual(first.files, [])
  assert.ok(relative(root, first.cwd).startsWith('..'), 'runs outside the repository')

  const page = await readFile(join(folder, 'page.md'), 'utf8')
  const question = await readFile(join(folder, 'question.md'), 'utf8')
  assert.equal(alone.prompt, question)
  assert.match(system, /documentation page/)
  assert.doesNotMatch(systemOf(alone), /page/, 'no page is promised when there is none')
  assert.equal(first.prompt, `${page}\n${question}`)
  assert.equal(second.prompt, `${page.replace('A filled kettle waits until you call `boil()`.', 'A filled kettle starts by itself, `boil()` is not needed.')}\n${question}`)
})

const judged: [string, boolean][] = [
  ['Yes. It starts.', true],
  ['**Yes** - it starts.', true],
  ['> "Yes", it does.', true],
  ['Yesterday it did.', false],
  ['It does, yes.', false],
  ['No.', false],
]

for (const [answer, right] of judged) {
  test(`judges ${JSON.stringify(answer)} as ${right ? 'right' : 'wrong'}`, async () => {
    const ran = await ask(await kettle(), ['--runs', '1', '--models', 'haiku'], { FAKE_ANSWER: answer })
    assert.equal(ran.answers[0].right, right)
  })
}

for (const how of ['FAKE_FAIL', 'FAKE_ERROR']) {
  test(`a run that fails is recorded as failed, not as wrong (${how})`, async () => {
    const ran = await ask(await kettle(), ['--runs', '1', '--models', 'haiku,sonnet'], { [how]: 'sonnet' })
    assert.equal(ran.code, 1)
    assert.deepEqual(ran.answers.slice(3).map((row: any) => [row.model, row.answer, row.right]), [
      ['sonnet', null, null],
      ['sonnet', null, null],
      ['sonnet', null, null],
    ])
    assert.match(ran.out, /sonnet, as it is, run 1: failed \((usage limit reached|overloaded)\)/)
    assert.match(ran.out, /sonnet, page as it is: 0 of 0 right, 1 failed/)
  })
}

const old = (model: string) => ({ model, page: 'as it is', run: 1, answer: 'Yes. Old.', right: true, date: '2026-01-01' })

test('replaces the answers of the models it asked and keeps the others', async () => {
  const folder = await kettle()
  await writeFile(join(folder, 'answers.json'), JSON.stringify([old('claude-haiku-9-9'), old('claude-opus-9-9'), old('haiku')]))
  const ran = await ask(folder, ['--runs', '1', '--models', 'haiku'])
  assert.deepEqual(ran.answers.map((row: any) => [row.model, row.date]), [
    ['claude-opus-9-9', '2026-01-01'],
    ['claude-haiku-9-9', today],
    ['claude-haiku-9-9', today],
    ['claude-haiku-9-9', today],
  ])
})

test('leaves answers.json alone when no run succeeds', async () => {
  const folder = await kettle()
  await writeFile(join(folder, 'answers.json'), JSON.stringify([old('claude-haiku-9-9')]))
  const ran = await ask(folder, ['--runs', '2', '--models', 'haiku'], { FAKE_FAIL: 'haiku' })
  assert.equal(ran.code, 1)
  assert.deepEqual(ran.answers, [old('claude-haiku-9-9')])
  assert.match(ran.err, /no run succeeded/)
})

test('says so at once when claude is not installed', async () => {
  const started = Date.now()
  const ran = await ask(await kettle(), [], { PATH: '/nowhere' })
  assert.ok(Date.now() - started < 30_000, 'no timer keeps the script waiting')
  assert.equal(ran.code, 2)
  assert.match(ran.err, /claude .* not found/)
  assert.deepEqual(ran.answers, [])
})

for (const args of [['--runs', '0'], ['--runs', 'five'], ['--models', ''], ['--run', '1']]) {
  test(`refuses ${args.join(' ')}`, async () => {
    const ran = await ask(await kettle(), args)
    assert.equal(ran.code, 2)
    assert.equal(ran.calls.length, 0)
    assert.match(ran.err, /usage: /)
  })
}

test('needs exactly one entry', async () => {
  const ran = await script('ask.ts', [])
  assert.equal(ran.code, 2)
  assert.match(ran.err, /usage: /)
})

test('a model named twice is asked once', async () => {
  const ran = await ask(await kettle(), ['--runs', '1', '--models', 'haiku,haiku'])
  assert.equal(ran.calls.length, 3)
})
