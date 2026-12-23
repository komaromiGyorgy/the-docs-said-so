/**
 * Writes the README's table from the entries.
 *
 *   node scripts/table.ts [--check] [--readme README.md] [--entries entries]
 *
 * --check writes nothing and exits 1 when the table is out of date.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join, relative, sep } from 'node:path'
import { parseArgs } from 'node:util'
import { entriesFolder, loadEntries, type Answer, type Entry } from './entry.ts'

const start = '<!-- table start -->'
const end = '<!-- table end -->'

const cell = (text: string): string => text.replace(/\s+/g, ' ').replaceAll('|', '\\|')

/** "1 of 5", with the failed runs counted apart. */
function score(rows: Answer[]): string {
  if (rows.length === 0) return 'not asked'
  const failed = rows.filter((row) => row.right === null).length
  const right = rows.filter((row) => row.right === true).length
  return `${right} of ${rows.length - failed}${failed ? `, ${failed} failed` : ''}`
}

/** Smallest model first, so asking one of them again does not move it in the table. */
function place(model: string): number {
  const at = ['haiku', 'sonnet', 'opus'].findIndex((family) => model.includes(family))
  return at < 0 ? 3 : at
}

function scores(answers: Answer[]): string {
  if (answers.length === 0) return 'not asked yet'
  const models = [...new Set(answers.map((row) => row.model))]
    .sort((a, b) => place(a) - place(b) || a.localeCompare(b))
  const days = (rows: Answer[]): string => [...new Set(rows.map((row) => row.date))].join(' and ')
  const oneDay = new Set(answers.map((row) => row.date)).size === 1
  const lines = models.map((model) => {
    const mine = answers.filter((row) => row.model === model)
    const before = score(mine.filter((row) => row.page === 'as it is'))
    const after = score(mine.filter((row) => row.page === 'corrected'))
    // Kept on one line, because the column is narrow and the numbers are what people look for.
    const numbers = `${before}, then ${after}`.replaceAll(' ', '&nbsp;')
    return `${model}: ${numbers}${oneDay ? '' : ` (${days(mine)})`}`
  })
  return [...lines, ...(oneDay ? [`asked ${days(answers)}`] : [])].join('<br>')
}

function table(entries: Entry[], from: string): string {
  const rows = entries.map((entry) => {
    const link = relative(from, entry.folder).split(sep).join('/')
    const state = entry.fixedBy ? `[fixed](${entry.fixedBy})` : entry.state
    return `| [${cell(`${entry.project} ${entry.version}`)}](${link}/): ${cell(entry.sentence)} | ${cell(entry.title)} | ${scores(entry.answers)} | ${state} |`
  })
  return [
    '| The docs say | What happens | Right answers with the page as it is, then with the sentence corrected | State |',
    '| --- | --- | --- | --- |',
    ...rows,
  ].join('\n')
}

try {
  const { values } = parseArgs({
    options: {
      check: { type: 'boolean', default: false },
      readme: { type: 'string', default: join(import.meta.dirname, '..', 'README.md') },
      entries: { type: 'string', default: entriesFolder },
    },
  })
  const readme = await readFile(values.readme, 'utf8')
  const from = readme.indexOf(start)
  const to = readme.indexOf(end)
  if (from < 0 || to < from) throw new Error(`${values.readme} needs the lines ${start} and ${end}`)

  const rows = table(await loadEntries(values.entries), dirname(values.readme))
  const written = `${readme.slice(0, from + start.length)}\n${rows}\n${readme.slice(to)}`

  if (written !== readme) {
    if (values.check) {
      console.error('the table in the README is out of date, run: npm run table')
      process.exitCode = 1
    } else {
      await writeFile(values.readme, written)
    }
  }
} catch (error: any) {
  console.error(error.message)
  process.exitCode = 2
}
