import { readFile, readdir } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'

/** What the model had in front of it, in the order in which it is asked. */
export const variants = ['no page', 'as it is', 'corrected'] as const
export type Variant = (typeof variants)[number]

export type Answer = {
  model: string
  page: Variant
  run: number
  /** null when the run failed. */
  answer: string | null
  right: boolean | null
  date: string
}

export type Entry = {
  name: string
  folder: string
  title: string
  project: string
  version: string
  page: string
  source: string
  commit: string
  sentence: string
  corrected: string
  found: string
  state: 'in the docs' | 'fixed'
  fixedBy: string | null
  pageText: string
  question: string
  startsWith: 'Yes' | 'No'
  answers: Answer[]
}

const questionEnding = 'Start with "Yes" or "No". Then one sentence on why.'

const isText = (value: unknown): boolean => typeof value === 'string' && value.trim() !== ''
const isUrl = (value: unknown): boolean => typeof value === 'string' && /^https?:\/\/\S+$/.test(value)
const isDate = (value: unknown): boolean => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

const fields: [string, (value: unknown) => boolean, string][] = [
  ['title', isText, 'a text'],
  ['project', isText, 'a text'],
  ['version', isText, 'a text'],
  ['page', isUrl, 'a web address'],
  ['source', isUrl, 'a web address'],
  ['commit', (value) => typeof value === 'string' && /^[0-9a-f]{40}$/.test(value), 'a full commit id'],
  ['sentence', isText, 'a text'],
  ['corrected', isText, 'a text'],
  ['found', isDate, 'a date like 2026-01-31'],
  ['state', (value) => value === 'in the docs' || value === 'fixed', '"in the docs" or "fixed"'],
  ['fixedBy', (value) => value === null || isUrl(value), 'null or a web address'],
]

function isAnswer(row: any): boolean {
  if (!row || !isText(row.model) || !isDate(row.date)) return false
  if (!variants.includes(row.page)) return false
  if (!Number.isInteger(row.run) || row.run < 1) return false
  if (row.answer === null) return row.right === null
  return typeof row.answer === 'string' && typeof row.right === 'boolean'
}

export async function loadEntry(folder: string): Promise<Entry> {
  const name = basename(resolve(folder))
  const fail = (what: string): never => {
    throw new Error(`${name}: ${what}`)
  }

  const text = (file: string): Promise<string> =>
    readFile(join(folder, file), 'utf8').catch(() => fail(`${file} cannot be read`))

  const json = async (file: string, content?: string): Promise<any> => {
    const raw = content ?? (await text(file))
    try {
      return JSON.parse(raw)
    } catch {
      return fail(`${file} is not JSON`)
    }
  }

  const entry = await json('entry.json')
  for (const [field, ok, wanted] of fields) {
    if (!ok(entry?.[field])) fail(`entry.json: "${field}" must be ${wanted}`)
  }
  if (entry.corrected === entry.sentence) fail('entry.json: "corrected" is the same as the sentence')
  if (entry.state === 'in the docs' && entry.fixedBy !== null) {
    fail('entry.json: "fixedBy" must be null while the sentence is in the docs')
  }

  const pageText = await text('page.md')
  const times = pageText.split(entry.sentence).length - 1
  if (times !== 1) fail(`the sentence is in page.md ${times} times, it must be there exactly once`)

  const question = await text('question.md')
  if (!question.trimEnd().endsWith(questionEnding)) fail(`question.md must end with: ${questionEnding}`)

  const startsWith = (await json('right.json'))?.startsWith
  if (startsWith !== 'Yes' && startsWith !== 'No') fail('right.json: "startsWith" must be "Yes" or "No"')

  // answers.json is the one file that is not there before the first `ask`.
  const stored = await readFile(join(folder, 'answers.json'), 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return '[]'
    return fail('answers.json cannot be read')
  })
  const answers = await json('answers.json', stored)
  if (!Array.isArray(answers) || !answers.every(isAnswer)) {
    fail('answers.json: every row needs model, page, run, answer, right and date')
  }

  return { ...entry, name, folder, pageText, question, startsWith, answers }
}

export const entriesFolder = join(import.meta.dirname, '..', 'entries')

export async function entryFolders(folder: string): Promise<string[]> {
  const found = await readdir(folder, { withFileTypes: true })
  const names = found.filter((item) => item.isDirectory()).map((item) => item.name).sort()
  return names.map((name) => join(folder, name))
}

export async function loadEntries(folder: string): Promise<Entry[]> {
  return Promise.all((await entryFolders(folder)).map(loadEntry))
}

export function correctedPage(entry: Entry): string {
  // Cut and join, because a replacement string would read `$&` and friends.
  return entry.pageText.split(entry.sentence).join(entry.corrected)
}
