/**
 * Writes the numbers into the READMEs: a small table for every entry, in the main README and in the entry's own.
 *
 *   node scripts/table.ts [--check] [--readme README.md] [--entries entries]
 *
 * In the main README the table of an entry goes between <!-- its-name --> and <!-- /its-name -->,
 * in the README of the entry between <!-- answers --> and <!-- /answers -->, with the date under it.
 * --check writes nothing and exits 1 when a table is out of date.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { count, entriesFolder, loadEntries, modelName, models, variants, type Answer, type Entry, type Variant } from './entry.ts'

const rows: Record<Variant, string> = {
  'no page': 'Without the page',
  'as it is': 'With the page',
  'corrected': 'With the sentence fixed',
}

const day = (date: string): string =>
  new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

function asked(answers: Answer[]): string {
  const days = [...new Set(answers.map((row) => row.date))].sort()
  if (days.length === 0) return ''
  return days.length === 1 ? `Asked on ${day(days[0]!)}. ` : `Asked between ${day(days[0]!)} and ${day(days.at(-1)!)}. `
}

const state = (entry: Entry): string =>
  entry.state === 'in the docs' ? 'The sentence is still in the docs.'
    : entry.fixedBy ? `The docs have been [fixed](${entry.fixedBy}).` : 'The docs have been fixed.'

/** Right answers per model and way of asking. Bold where the page left a model with fewer right answers than it had without. */
function table(entry: Entry): string {
  const ids = models(entry.answers)
  if (ids.length === 0) return 'No model has been asked yet.'
  const of = (model: string, page: Variant) => count(entry.answers.filter((row) => row.model === model), page)
  const all = ids.flatMap((model) => variants.map((page) => of(model, page).of))
  const same = new Set(all).size === 1
  const cell = (model: string, page: Variant): string => {
    const [here, before] = [of(model, page), of(model, 'no page')]
    if (here.of + here.failed === 0) return 'not asked'
    const text = `${here.right}${same ? '' : ` of ${here.of}`}${here.failed ? ` (${here.failed} failed)` : ''}`
    return page === 'as it is' && here.right * before.of < before.right * here.of ? `**${text}**` : text
  }
  const line = (cells: string[]): string => `| ${cells.join(' | ')} |`
  return [
    line([same ? `Right answers out of ${all[0]}` : 'Right answers', ...ids.map(modelName)]),
    line(['---', ...ids.map(() => ':-:')]),
    ...variants.map((page) => line([rows[page], ...ids.map((model) => cell(model, page))])),
  ].join('\n')
}

function put(text: string, name: string, content: string, file: string): string {
  const [start, end] = [`<!-- ${name} -->`, `<!-- /${name} -->`]
  const [from, to] = [text.indexOf(start), text.indexOf(end)]
  if (from < 0 || to < from) throw new Error(`${file} needs the lines ${start} and ${end}`)
  return `${text.slice(0, from + start.length)}\n${content}\n${text.slice(to)}`
}

try {
  const { values } = parseArgs({
    options: {
      check: { type: 'boolean', default: false },
      readme: { type: 'string', default: join(import.meta.dirname, '..', 'README.md') },
      entries: { type: 'string', default: entriesFolder },
    },
  })
  const entries = await loadEntries(values.entries)
  const files = new Map<string, { was: string; now: string }>()
  for (const file of [values.readme, ...entries.map((entry) => join(entry.folder, 'README.md'))]) {
    const was = await readFile(file, 'utf8')
    files.set(file, { was, now: was })
  }
  const fill = (file: string, name: string, content: string): void => {
    const texts = files.get(file)!
    texts.now = put(texts.now, name, content, file)
  }
  for (const entry of entries) {
    fill(values.readme, entry.name, entry.state === 'fixed' ? `${table(entry)}\n\n${state(entry)}` : table(entry))
    fill(join(entry.folder, 'README.md'), 'answers', `${table(entry)}\n\n${asked(entry.answers)}${state(entry)}`)
  }

  const stale = [...files].filter(([, { was, now }]) => was !== now)
  if (values.check) {
    for (const [file] of stale) console.error(`${file} is out of date, run: npm run table`)
    if (stale.length > 0) process.exitCode = 1
  } else {
    for (const [file, { now }] of stale) await writeFile(file, now)
  }
} catch (error: any) {
  console.error(error.message)
  process.exitCode = 2
}
