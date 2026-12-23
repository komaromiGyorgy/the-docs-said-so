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

test('writes one row per entry between the markers and leaves the rest', async () => {
  const { readme, run } = await repo([
    row('claude-haiku-9-9', 'as it is', 1, false),
    row('claude-haiku-9-9', 'as it is', 2, true),
    row('claude-haiku-9-9', 'corrected', 1, true),
    row('claude-haiku-9-9', 'corrected', 2, true),
    row('claude-opus-9-9', 'as it is', 1, true),
    row('claude-opus-9-9', 'corrected', 1, true),
    row('claude-opus-9-9', 'corrected', 2, null),
  ])
  const ran = await run()
  assert.equal(ran.code, 0, ran.err)
  assert.equal(await readFile(readme, 'utf8'), `Before.

<!-- table start -->
| The docs say | What happens | Right answers with the page as it is, then with the sentence corrected | State |
| --- | --- | --- | --- |
| [Teapot 2.0.0](entries/kettle/): A filled kettle waits until you call \`boil()\`. | The kettle starts when it is filled | claude-haiku-9-9: 1&nbsp;of&nbsp;2,&nbsp;then&nbsp;2&nbsp;of&nbsp;2<br>claude-opus-9-9: 1&nbsp;of&nbsp;1,&nbsp;then&nbsp;1&nbsp;of&nbsp;1,&nbsp;1&nbsp;failed<br>asked 2026-01-02 | in the docs |
<!-- table end -->

After | this.
`)
})

test('says when an entry has not been asked about, and links what fixed it', async () => {
  const { entry, readme, run } = await repo()
  await setFields(entry, { state: 'fixed', fixedBy: 'https://example.test/pull/1' })
  await run()
  assert.match(await readFile(readme, 'utf8'), /\| not asked yet \| \[fixed\]\(https:\/\/example\.test\/pull\/1\) \|/)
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
  const { readme, run } = await repo(['opus', 'other', 'sonnet', 'haiku'].map(
    (name) => row(`claude-${name}-9-9`, 'as it is', 1, true),
  ))
  await run()
  const listed = [...(await readFile(readme, 'utf8')).matchAll(/claude-(\w+)-9-9:/g)].map((match) => match[1])
  assert.deepEqual(listed, ['haiku', 'sonnet', 'opus', 'other'])
})

test('gives each model its own date when they were asked on different days', async () => {
  const { readme, run } = await repo([
    row('claude-haiku-9-9', 'as it is', 1, true, '2026-01-02'),
    row('claude-opus-9-9', 'as it is', 1, true, '2026-03-04'),
  ])
  await run()
  const written = await readFile(readme, 'utf8')
  assert.match(written, /claude-haiku-9-9: [^<|]* \(2026-01-02\)<br>claude-opus-9-9: [^<|]* \(2026-03-04\) \|/)
  assert.doesNotMatch(written, /asked 2026/)
})
