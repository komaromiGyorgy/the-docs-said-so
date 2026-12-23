// The repository's own entries and texts, as they are committed.
import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import { entriesFolder, loadEntries, variants } from '../scripts/entry.ts'
import { root, script } from './helpers.ts'

const entries = await loadEntries(entriesFolder)

test('there is at least one entry, and every entry loads', () => {
  assert.ok(entries.length > 0)
})

test('the table in the README is up to date', async () => {
  const ran = await script('table.ts', ['--check'])
  assert.equal(ran.code, 0, ran.err)
})

for (const entry of entries) {
  test(`${entry.name} has its README, the licence of the page and the proof with its output`, async () => {
    for (const file of ['README.md', 'page.LICENSE', 'proof/run.sh', 'proof/output.txt']) {
      await access(join(entry.folder, file))
    }
  })

  test(`${entry.name}: the README gives the numbers that answers.json holds`, async () => {
    const readme = await readFile(join(entry.folder, 'README.md'), 'utf8')
    assert.ok(entry.answers.length > 0)
    for (const model of new Set(entry.answers.map((row) => row.model))) {
      const cells = variants.map((page) => {
        const answered = entry.answers.filter((row) => row.model === model && row.page === page && row.right !== null)
        return `${answered.filter((row) => row.right).length} of ${answered.length} right`
      })
      assert.ok(readme.includes(`| ${model} | ${cells.join(' | ')} |`), `${model}: ${cells.join(', ')}`)
    }
    assert.ok(readme.includes(entry.sentence), 'quotes the sentence')
    assert.ok(readme.includes(entry.corrected), 'quotes the correction')
  })
}

test('the output shown in the README is what check and ask really print', async () => {
  const readme = await readFile(join(root, 'README.md'), 'utf8')
  const said = { 'in the docs': 'still in the docs', fixed: 'fixed, the sentence is not in the docs' }
  const printed = entries.map((entry) => `${entry.name}: ${said[entry.state]}\n`).join('')
  assert.ok(readme.includes(`$ npm run check\n${printed}`))

  const line = /^(haiku|sonnet|opus), (no page|as it is|corrected), run (\d+): (right|wrong)\. (.+)$/m.exec(readme)
  assert.ok(line, 'one line of ask is quoted')
  const [, model, page, run, verdict, answer] = line
  assert.ok(entries.some((entry) => entry.answers.some((row) => (
    row.model.includes(model!) && row.page === page && row.run === Number(run)
      && row.right === (verdict === 'right') && row.answer?.replace(/\s+/g, ' ') === answer
  ))), 'the quoted answer is in an answers.json')
})

test('the README opens with real answers and the numbers behind them', async () => {
  const opening = (await readFile(join(root, 'README.md'), 'utf8')).split('<!-- table start -->')[0]!
  const { answers } = entries.find((entry) => entry.name === 'nuxt-alias-in-layers')!
  const words = ['zero', 'once', 'twice', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
  const opus = variants.map((page) => answers.filter((row) => row.model.includes('opus') && row.page === page && row.right !== null))
  const [without, before, after] = opus.map((rows) => rows.filter((row) => row.right).length) as [number, number, number]
  assert.ok(opus.every((rows) => rows.length === 10))
  assert.match(opening, new RegExp(`Asked ten times with nothing to read, it was right ${words[without]} times`))
  assert.match(opening, new RegExp(`right ${words[before]} and wrong ${words[10 - before]} times`))
  assert.match(opening, new RegExp(`With that sentence corrected, it was right ${words[after]} times`))
  const quotes = [...opening.matchAll(/^> (.+)$/gm)].map(([, quote]) => quote)
  assert.equal(quotes.length, 2)
  assert.ok(opus[0]!.some((row) => row.right && row.answer === quotes[0]), 'the first quote is a right answer without the page')
  assert.ok(opus[1]!.some((row) => !row.right && row.answer === quotes[1]), 'the second is a wrong one with the page')
})

test('the workflows test on Node 22 and 24 and check every week', async () => {
  const testing = await readFile(join(root, '.github', 'workflows', 'test.yml'), 'utf8')
  assert.match(testing, /node: \[22, 24\]/)
  assert.match(testing, /contents: read/)
  const weekly = await readFile(join(root, '.github', 'workflows', 'check.yml'), 'utf8')
  assert.match(weekly, /cron: /)
  assert.match(weekly, /npm run check/)
  assert.match(weekly, /contents: read/)
})
