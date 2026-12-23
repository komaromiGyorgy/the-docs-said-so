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
import { entriesFolder, loadEntries, variants, type Answer, type Entry, type Variant } from './entry.ts'

const start = '<!-- table start -->'
const end = '<!-- table end -->'

const cell = (text: string): string => text.replace(/\s+/g, ' ').replaceAll('|', '\\|')

/** "Haiku 5.5" for claude-haiku-5-5. Any other id stays as it is. */
function modelName(id: string): string {
  const [, family, major, minor] = /^claude-([a-z]+)-(\d+)(?:-(\d+))?$/.exec(id) ?? []
  if (!family) return id
  return `${family.charAt(0).toUpperCase()}${family.slice(1)} ${minor ? `${major}.${minor}` : major}`
}

/** Smallest model first, so asking one of them again does not move it in the table. */
function place(model: string): number {
  const at = ['haiku', 'sonnet', 'opus'].findIndex((family) => model.includes(family))
  return at < 0 ? 3 : at
}

type Count = { right: number; of: number }

function count(answers: Answer[], page: Variant): Count {
  const asked = answers.filter((row) => row.page === page && row.right !== null)
  return { right: asked.filter((row) => row.right).length, of: asked.length }
}

/** How often each question was asked, when that is the same everywhere. */
function runs(entries: Entry[]): number | null {
  const all = entries.flatMap((entry) => (
    [...new Set(entry.answers.map((row) => row.model))].flatMap((model) => (
      variants.map((page) => count(entry.answers.filter((row) => row.model === model), page).of)
    ))
  ))
  return new Set(all).size === 1 ? all[0]! : null
}

/** "10 → 1 → 10", in bold when the model gave fewer right answers with the page than without. Failed runs are counted apart. */
function score(answers: Answer[], outOf: number | null): string {
  if (answers.length === 0) return 'not asked'
  const counts = variants.map((page) => count(answers, page))
  const failed = answers.filter((row) => row.right === null).length
  // Kept on one line, because the numbers are what people look for.
  const numbers = counts.map(({ right, of }) => (of === 0 ? '?' : outOf ? right : `${right}/${of}`)).join('&nbsp;→&nbsp;')
  const [without, before] = counts as [Count, Count, Count]
  const worse = before.right * without.of < without.right * before.of
  return `${worse ? `**${numbers}**` : numbers}${failed ? ` (${failed} failed)` : ''}`
}

function about(answers: Answer[], outOf: number | null): string {
  if (answers.length === 0) return 'No model has been asked yet.'
  const days = [...new Set(answers.map((row) => row.date))].sort()
  const asked = days.length === 1 ? `on ${days[0]}` : `between ${days[0]} and ${days.at(-1)}`
  return `Right answers out of ${outOf ?? 'all runs'}: without the page → with the page as it is → with that one sentence corrected. Bold means the page made it worse. Asked ${asked}.`
}

function table(entries: Entry[], from: string): string {
  const all = entries.flatMap((entry) => entry.answers)
  const models = [...new Set(all.map((row) => row.model))].sort((a, b) => place(a) - place(b) || a.localeCompare(b))
  const outOf = runs(entries)
  const line = (cells: string[]): string => `| ${cells.join(' | ')} |`
  const head = ['The docs say', 'What happens', ...models.map(modelName)]
  const rows = entries.map((entry) => {
    const link = relative(from, entry.folder).split(sep).join('/')
    const state = entry.fixedBy ? `[fixed](${entry.fixedBy})` : entry.state === 'in the docs' ? 'still in the docs' : entry.state
    const says = `[${cell(`${entry.project} ${entry.version}`)}](${link}/), ${state}: ${cell(entry.sentence)}`
    const scores = models.map((model) => score(entry.answers.filter((row) => row.model === model), outOf))
    return line([says, cell(entry.title), ...scores])
  })
  return [about(all, outOf), '', line(head), line(head.map(() => '---')), ...rows].join('\n')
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
