import assert from 'node:assert/strict'
import { cp, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { kettle, script, setFields } from './helpers.ts'

const mainText = 'Before.\n\n<!-- kettle -->\nold table\n<!-- /kettle -->\n\nAfter | this.\n'
const entryText = '# Kettle\n\n<!-- answers -->\n<!-- /answers -->\n\nThe end.\n'

const row = (model: string, page: string, run: number, right: boolean | null, date = '2026-01-02') =>
  ({ model, page, run, answer: right === null ? null : 'an answer', right, date })

/** `right` of `of` answers for one model and one of the three ways to ask. */
const rows = (model: string, page: string, right: number, of = 2) =>
  Array.from({ length: of }, (_, i) => row(model, page, i + 1, i < right))

/** A README next to an `entries` folder that holds the invented entry. */
async function repo(answers: unknown[] = []) {
  const folder = await kettle({}, 'entries-source')
  const top = dirname(folder)
  const entry = join(top, 'entries', 'kettle')
  await cp(folder, entry, { recursive: true })
  await writeFile(join(entry, 'answers.json'), JSON.stringify(answers))
  const [main, own] = [join(top, 'README.md'), join(entry, 'README.md')]
  await writeFile(main, mainText)
  await writeFile(own, entryText)
  const run = (...args: string[]) => script('table.ts', ['--readme', main, '--entries', join(top, 'entries'), ...args])
  return { entry, main, own, run, read: () => readFile(main, 'utf8') }
}

test('puts the same table into the README and into the entry, where the date is too, and leaves the rest', async () => {
  const { main, own, run } = await repo([
    ...rows('claude-haiku-9-9', 'no page', 2),
    ...rows('claude-haiku-9-9', 'as it is', 1),
    ...rows('claude-haiku-9-9', 'corrected', 2),
    ...rows('claude-opus-9-9', 'no page', 0),
    ...rows('claude-opus-9-9', 'as it is', 0),
    ...rows('claude-opus-9-9', 'corrected', 2),
  ])
  const ran = await run()
  assert.equal(ran.code, 0, ran.err)
  const table = `| Right answers out of 2 | Haiku 9.9 | Opus 9.9 |
| --- | :-: | :-: |
| Without the page | 2 | 0 |
| With the page | **1** | 0 |
| With the sentence fixed | 2 | 2 |`
  assert.equal(await readFile(main, 'utf8'), `Before.\n\n<!-- kettle -->\n${table}\n<!-- /kettle -->\n\nAfter | this.\n`)
  const date = 'Asked on 2 January 2026. The sentence is still in the docs.'
  assert.equal(await readFile(own, 'utf8'), `# Kettle\n\n<!-- answers -->\n${table}\n\n${date}\n<!-- /answers -->\n\nThe end.\n`)
})

test('a wrong answer that was wrong without the page too is not the fault of the page', async () => {
  const { run, read } = await repo([
    ...rows('claude-haiku-9-9', 'no page', 1),
    ...rows('claude-haiku-9-9', 'as it is', 1),
    ...rows('claude-haiku-9-9', 'corrected', 2),
  ])
  await run()
  assert.match(await read(), /^\| With the page \| 1 \|$/m)
})

test('gives each number its own total when they were not asked equally often', async () => {
  const { run, read } = await repo([
    ...rows('claude-haiku-9-9', 'no page', 3, 3),
    ...rows('claude-haiku-9-9', 'as it is', 1),
    row('claude-haiku-9-9', 'corrected', 1, true),
    row('claude-haiku-9-9', 'corrected', 2, null),
    row('claude-opus-9-9', 'as it is', 1, true),
  ])
  await run()
  const written = await read()
  assert.match(written, /^\| Right answers \| Haiku 9\.9 \| Opus 9\.9 \|$/m)
  assert.match(written, /^\| Without the page \| 3 of 3 \| not asked \|$/m)
  assert.match(written, /^\| With the page \| \*\*1 of 2\*\* \| 1 of 1 \|$/m)
  assert.match(written, /^\| With the sentence fixed \| 1 of 1 \(1 failed\) \| not asked \|$/m)
})

test('says when nothing has been asked yet, and links what fixed the docs', async () => {
  const { entry, main, own, run } = await repo()
  await setFields(entry, { state: 'fixed', fixedBy: 'https://example.test/pull/1' })
  await run()
  for (const file of [main, own]) {
    const said = 'No model has been asked yet.\n\nThe docs have been [fixed](https://example.test/pull/1).\n<!-- /'
    assert.ok((await readFile(file, 'utf8')).includes(`-->\n${said}`), file)
  }
})

test('--check fails when a table is out of date, and changes nothing', async () => {
  const { main, own, run } = await repo()
  const stale = await run('--check')
  assert.equal(stale.code, 1)
  assert.ok(stale.err.includes(`${main} is out of date`) && stale.err.includes(`${own} is out of date`), stale.err)
  assert.equal(await readFile(main, 'utf8'), mainText)
  assert.equal(await readFile(own, 'utf8'), entryText)

  await run()
  assert.equal((await run('--check')).code, 0)
  await writeFile(own, entryText)
  const again = await run('--check')
  assert.equal(again.code, 1)
  assert.ok(!again.err.includes(main) && again.err.includes(own), again.err)
})

test('a README without the markers is refused, and then nothing is written at all', async () => {
  const { main, own, run } = await repo()
  await writeFile(own, 'No markers here.\n')
  const ran = await run()
  assert.equal(ran.code, 2)
  assert.match(ran.err, /<!-- answers --> and <!-- \/answers -->/)
  assert.equal(await readFile(own, 'utf8'), 'No markers here.\n')
  assert.equal(await readFile(main, 'utf8'), mainText)
})

test('lists the models in one order, however the answers were stored', async () => {
  const { run, read } = await repo(['claude-opus-9-9', 'something-else', 'claude-sonnet-9', 'claude-haiku-9-9'].map(
    (model) => row(model, 'as it is', 1, true),
  ))
  await run()
  assert.match(await read(), /^\| Right answers \| Haiku 9\.9 \| Sonnet 9 \| Opus 9\.9 \| something-else \|$/m)
})

test('says from when to when it was asked, if that was not one day', async () => {
  const { own, run } = await repo([
    row('claude-haiku-9-9', 'as it is', 1, true, '2026-03-04'),
    row('claude-opus-9-9', 'as it is', 1, true, '2026-01-02'),
  ])
  await run()
  assert.match(await readFile(own, 'utf8'), /^Asked between 2 January 2026 and 4 March 2026\. /m)
})
