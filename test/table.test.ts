import assert from 'node:assert/strict'
import { cp, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { kettle, script, setFields } from './helpers.ts'

const readmeText = 'Before.\n\n<!-- table start -->\nold table\n<!-- table end -->\n\nAfter | this.\n'

const row = (model: string, page: string, run: number, right: boolean | null, date = '2026-01-02') =>
  ({ model, page, run, answer: right === null ? null : 'an answer', right, date })

/** A README next to an `entries` folder that holds the invented entry. */
async function repo(answers: unknown[] = []) {
  const folder = await kettle({}, 'entries-source')
  const top = dirname(folder)
  const entry = join(top, 'entries', 'kettle')
  await cp(folder, entry, { recursive: true })
  await writeFile(join(entry, 'answers.json'), JSON.stringify(answers))
  const readme = join(top, 'README.md')
  await writeFile(readme, readmeText)
  const run = (...args: string[]) => script('table.ts', ['--readme', readme, '--entries', join(top, 'entries'), ...args])
  return { top, entry, readme, run }
}

/** `right` of `of` answers for one model and one of the three ways to ask. */
const rows = (model: string, page: string, right: number, of = 2) =>
  Array.from({ length: of }, (_, i) => row(model, page, i + 1, i < right))

test('writes one row per entry between the markers and leaves the rest', async () => {
  const { readme, run } = await repo([
    ...rows('claude-haiku-9-9', 'no page', 2),
    ...rows('claude-haiku-9-9', 'as it is', 1),
    ...rows('claude-haiku-9-9', 'corrected', 2),
    ...rows('claude-opus-9-9', 'no page', 0),
    ...rows('claude-opus-9-9', 'as it is', 0),
    ...rows('claude-opus-9-9', 'corrected', 2),
  ])
  const ran = await run()
  assert.equal(ran.code, 0, ran.err)
  assert.equal(await readFile(readme, 'utf8'), `Before.

<!-- table start -->
Right answers out of 2: without the page → with the page as it is → with that one sentence corrected. Bold means the page made it worse. Asked on 2026-01-02.

| The docs say | What happens | Haiku 9.9 | Opus 9.9 |
| --- | --- | --- | --- |
| [Teapot 2.0.0](entries/kettle/), still in the docs: A filled kettle waits until you call \`boil()\`. | The kettle starts when it is filled | **2&nbsp;→&nbsp;1&nbsp;→&nbsp;2** | 0&nbsp;→&nbsp;0&nbsp;→&nbsp;2 |
<!-- table end -->

After | this.
`)
})

test('a wrong answer that was wrong without the page too is not the fault of the page', async () => {
  const { readme, run } = await repo([
    ...rows('claude-haiku-9-9', 'no page', 1),
    ...rows('claude-haiku-9-9', 'as it is', 1),
    ...rows('claude-haiku-9-9', 'corrected', 2),
  ])
  await run()
  assert.match(await readFile(readme, 'utf8'), /\| 1&nbsp;→&nbsp;1&nbsp;→&nbsp;2 \|$/m)
})

test('gives each number its own total when they were not asked equally often', async () => {
  const { top, entry, readme, run } = await repo([
    ...rows('claude-haiku-9-9', 'no page', 3, 3),
    ...rows('claude-haiku-9-9', 'as it is', 1),
    row('claude-haiku-9-9', 'corrected', 1, true),
    row('claude-haiku-9-9', 'corrected', 2, null),
  ])
  await cp(entry, join(top, 'entries', 'other'), { recursive: true })
  await writeFile(join(top, 'entries', 'other', 'answers.json'), JSON.stringify([row('claude-opus-9-9', 'as it is', 1, true)]))
  await run()
  const written = await readFile(readme, 'utf8')
  assert.match(written, /^Right answers out of all runs: without the page →/m)
  assert.match(written, /\| \*\*3\/3&nbsp;→&nbsp;1\/2&nbsp;→&nbsp;1\/1\*\* \(1 failed\) \| not asked \|$/m)
  assert.match(written, /entries\/other\/\), still in the docs: .*\| not asked \| \?&nbsp;→&nbsp;1\/1&nbsp;→&nbsp;\? \|$/m)
  assert.doesNotMatch(written, /All 2 entries/, 'what a model never knew is not added up as harm done by the docs')
})

test('says when nothing has been asked yet, and links what fixed an entry', async () => {
  const { entry, readme, run } = await repo()
  await setFields(entry, { state: 'fixed', fixedBy: 'https://example.test/pull/1' })
  await run()
  const written = await readFile(readme, 'utf8')
  assert.match(written, /\| The docs say \| What happens \|$/m)
  assert.match(written, /\| \[Teapot 2\.0\.0\]\(entries\/kettle\/\), \[fixed\]\(https:\/\/example\.test\/pull\/1\): A filled/)
  assert.match(written, /No model has been asked yet\./)
})

test('a bar or a line break in a text does not break the table', async () => {
  const { entry, readme, run } = await repo()
  await setFields(entry, { title: 'Either a | b\nor c' })
  await run()
  assert.match(await readFile(readme, 'utf8'), /\| Either a \\\| b or c \|/)
})

test('--check fails when the table is out of date, and changes nothing', async () => {
  const { readme, run } = await repo()
  const stale = await run('--check')
  assert.equal(stale.code, 1)
  assert.match(stale.err, /out of date/)
  assert.equal(await readFile(readme, 'utf8'), readmeText)
  await run()
  assert.equal((await run('--check')).code, 0)
})

test('a README without the markers is refused', async () => {
  const { readme, run } = await repo()
  await writeFile(readme, 'No markers here.\n')
  const ran = await run()
  assert.equal(ran.code, 2)
  assert.match(ran.err, /<!-- table start -->/)
  assert.equal(await readFile(readme, 'utf8'), 'No markers here.\n')
})

test('lists the models in one order, however the answers were stored', async () => {
  const { readme, run } = await repo(['claude-opus-9-9', 'something-else', 'claude-sonnet-9', 'claude-haiku-9-9'].map(
    (model) => row(model, 'as it is', 1, true),
  ))
  await run()
  assert.match(await readFile(readme, 'utf8'), /\| What happens \| Haiku 9\.9 \| Sonnet 9 \| Opus 9\.9 \| something-else \|$/m)
})

test('says from when to when it was asked, if that was not one day', async () => {
  const { readme, run } = await repo([
    row('claude-haiku-9-9', 'as it is', 1, true, '2026-03-04'),
    row('claude-opus-9-9', 'as it is', 1, true, '2026-01-02'),
  ])
  await run()
  assert.match(await readFile(readme, 'utf8'), /Asked between 2026-01-02 and 2026-03-04\./)
})
