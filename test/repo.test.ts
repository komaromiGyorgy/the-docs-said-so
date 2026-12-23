// The repository's own entries and texts, as they are committed.
import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import { count, entriesFolder, loadEntries, variants } from '../scripts/entry.ts'
import { root, script } from './helpers.ts'

const entries = await loadEntries(entriesFolder)

test('there is at least one entry, and every entry loads', () => {
  assert.ok(entries.length > 0)
})

test('the tables and the picture are up to date', async () => {
  const [tables, picture] = await Promise.all([script('table.ts', ['--check']), script('picture.ts', ['--check'])])
  assert.equal(tables.code, 0, tables.err)
  assert.equal(picture.code, 0, picture.err)
})

for (const entry of entries) {
  test(`${entry.name} has its README, the licence of the page and the proof with its output`, async () => {
    for (const file of ['README.md', 'page.LICENSE', 'proof/run.sh', 'proof/output.txt']) {
      await access(join(entry.folder, file))
    }
  })

  test(`${entry.name}: the README quotes the files next to it`, async () => {
    const readme = await readFile(join(entry.folder, 'README.md'), 'utf8')
    assert.ok(entry.answers.length > 0)
    assert.ok(readme.startsWith(`# ${entry.title}\n`), 'the title')
    assert.ok(readme.includes(`> ${entry.sentence}\n`), 'the sentence')
    assert.ok(readme.includes(entry.corrected), 'the corrected sentence')
    assert.ok(readme.includes(`> ${entry.question.split(/\s+Start with/)[0]}\n`), 'the question')
    assert.ok(readme.includes(`The right answer is ${entry.startsWith.toLowerCase()}.`), 'the right answer')
    assert.ok(readme.includes(`(${entry.page})`) && readme.includes(`/blob/${entry.commit}/`), 'links to the page')
    for (const [, quote] of readme.matchAll(/^> ((?:Yes|No)\b.*)$/gm)) {
      assert.ok(entry.answers.some((row) => row.answer === quote), `not in answers.json: ${quote}`)
    }
  })
}

const readme = await readFile(join(root, 'README.md'), 'utf8')

test('the output shown in the README is what check and ask really print', () => {
  const said = { 'in the docs': 'still in the docs', fixed: 'fixed, the sentence is not in the docs' }
  const printed = entries.map((entry) => `${entry.name}: ${said[entry.state]}`)
  assert.ok(readme.includes(['```', ...printed, '```'].map((line) => `   ${line}\n`).join('')))

  const line = /^(haiku|sonnet|opus), (no page|as it is|corrected), run (\d+): (right|wrong)\. (.+)$/m.exec(readme)
  assert.ok(line, 'one line of ask is quoted')
  const [, model, page, run, verdict, answer] = line
  assert.ok(entries.some((entry) => entry.answers.some((row) => (
    row.model.includes(model!) && row.page === page && row.run === Number(run)
      && row.right === (verdict === 'right') && row.answer?.replace(/\s+/g, ' ') === answer
  ))), 'the quoted answer is in an answers.json')
})

test('the numbers in the sentences of the README are the ones in answers.json', () => {
  const words = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
  const right = (name: string, model: string): number[] => {
    const answers = entries.find((entry) => entry.name === name)!.answers.filter((row) => row.model.includes(model))
    assert.equal(answers.length, 30)
    assert.deepEqual([...new Set(answers.map((row) => row.date))], ['2026-12-23'])
    return variants.map((page) => count(answers, page).right)
  }
  const flat = readme.replace(/\s+/g, ' ')
  const says = (text: string): void => assert.ok(flat.includes(text), text)

  const [memory, page, fixed] = right('nuxt-alias-in-layers', 'opus') as [number, number, number]
  says(`From memory, without the docs: ${memory} of 10 right. After reading the docs page: ${page} of 10 right. After reading it with one sentence fixed: ${fixed} of 10 right.`)
  says(`from ${words[memory]} right answers to ${words[page]}.`)
  says(`${words[10 - page]} times out of ten it went with the page`)
  const [before, after] = right('nuxt-reload-state-not-saved', 'haiku') as [number, number, number]
  says(`went from ${before} right answers to ${after}.`)
  const [, seven] = right('vitest-snapshot-entry-point', 'opus') as [number, number, number]
  says(`in ${10 - seven} of 10 tries`)
  says(`it was ${seven} out of 10.`)

  says('I asked on 23 December 2026')
  assert.equal(flat.includes('all four sentences were still in the docs that day'), entries.length === 4)
  says(`${3 * 10 * variants.length} calls for one entry and ${3 * 10 * variants.length * entries.length} for all`)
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
