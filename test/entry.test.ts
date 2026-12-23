import assert from 'node:assert/strict'
import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import { correctedPage, loadEntry } from '../scripts/entry.ts'
import { kettle, setFields } from './helpers.ts'

test('loads every part of an entry', async () => {
  const folder = await kettle()
  const entry = await loadEntry(folder)
  assert.equal(entry.name, 'kettle')
  assert.equal(entry.project, 'Teapot')
  assert.equal(entry.state, 'in the docs')
  assert.equal(entry.fixedBy, null)
  assert.equal(entry.startsWith, 'Yes')
  assert.match(entry.pageText, /^# Kettle/)
  assert.match(entry.question, /Then one sentence on why\.\n?$/)
  assert.deepEqual(entry.answers, [])
})

test('an entry that has not been asked about yet has no answers.json', async () => {
  const folder = await kettle()
  await rm(join(folder, 'answers.json'))
  assert.deepEqual((await loadEntry(folder)).answers, [])
})

const fields = ['title', 'project', 'version', 'page', 'source', 'commit', 'sentence', 'corrected', 'found', 'state', 'fixedBy']

for (const field of fields) {
  test(`names the field when ${field} is missing`, async () => {
    const folder = await kettle()
    await setFields(folder, { [field]: undefined })
    await assert.rejects(loadEntry(folder), new RegExp(`kettle: entry\\.json: "${field}"`))
  })
}

const wrong: [string, unknown][] = [
  ['title', ''],
  ['project', 7],
  ['page', 'docs/kettle.md'],
  ['source', 'file:///kettle.md'],
  ['commit', 'main'],
  ['found', '2 January 2026'],
  ['state', 'open'],
  ['fixedBy', 'soon'],
  ['corrected', 'A filled kettle waits until you call `boil()`.'],
]

for (const [field, value] of wrong) {
  test(`refuses ${field} set to ${JSON.stringify(value)}`, async () => {
    const folder = await kettle({ [field]: value })
    await assert.rejects(loadEntry(folder), new RegExp(`"${field}"`))
  })
}

test('an entry still in the docs cannot name what fixed it', async () => {
  const folder = await kettle({ fixedBy: 'https://example.test/pull/1' })
  await assert.rejects(loadEntry(folder), /"fixedBy"/)
})

test('a fixed entry may name what fixed it', async () => {
  const folder = await kettle({ state: 'fixed', fixedBy: 'https://example.test/pull/1' })
  assert.equal((await loadEntry(folder)).fixedBy, 'https://example.test/pull/1')
})

test('refuses a sentence that is not in the page', async () => {
  const folder = await kettle({ sentence: 'The kettle whistles.' })
  await assert.rejects(loadEntry(folder), /sentence is in page\.md 0 times/)
})

test('refuses a sentence that is in the page twice', async () => {
  const folder = await kettle()
  const page = join(folder, 'page.md')
  await writeFile(page, (await readFile(page, 'utf8')).repeat(2))
  await assert.rejects(loadEntry(folder), /sentence is in page\.md 2 times/)
})

test('refuses a question that does not ask for Yes or No first', async () => {
  const folder = await kettle()
  await writeFile(join(folder, 'question.md'), 'Does it boil?\n')
  await assert.rejects(loadEntry(folder), /question\.md/)
})

test('refuses a right answer that is neither Yes nor No', async () => {
  const folder = await kettle()
  await writeFile(join(folder, 'right.json'), '{ "startsWith": "Maybe" }')
  await assert.rejects(loadEntry(folder), /right\.json/)
})

test('refuses an answer row with a missing field', async () => {
  const folder = await kettle()
  await writeFile(join(folder, 'answers.json'), '[{ "model": "claude-x", "page": "as it is", "run": 1 }]')
  await assert.rejects(loadEntry(folder), /answers\.json/)
})

test('names the file that cannot be read', async () => {
  const folder = await kettle()
  await rm(join(folder, 'page.md'))
  await assert.rejects(loadEntry(folder), /kettle: page\.md/)
})

test('the corrected page differs in that sentence only, also when it holds dollar signs', async () => {
  const corrected = 'It costs $& and $1 to boil.'
  const entry = await loadEntry(await kettle({ corrected }))
  assert.equal(correctedPage(entry), entry.pageText.replace(entry.sentence, () => corrected))
  assert.ok(correctedPage(entry).includes(corrected))
  assert.ok(!correctedPage(entry).includes(entry.sentence))
})

test('names right.json also when it holds nothing', async () => {
  const folder = await kettle()
  await writeFile(join(folder, 'right.json'), 'null')
  await assert.rejects(loadEntry(folder), /kettle: right\.json/)
})
