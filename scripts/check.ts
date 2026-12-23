/**
 * Is each sentence still in the docs?
 *
 *   node scripts/check.ts [entry folder ...]     without folders: every entry
 *
 * Exit 0: every state in entry.json matches. 1: one does not. 2: a page or an entry could not be read.
 */
import { parseArgs } from 'node:util'
import { entriesFolder, entryFolders, loadEntry, type Entry } from './entry.ts'

type Result = { said: string; code: 0 | 1 | 2 }

const collapse = (text: string): string => text.replace(/\s+/g, ' ').trim()

async function check(entry: Entry): Promise<Result> {
  const fixed = entry.state === 'fixed'
  let response: Response
  let text: string
  try {
    response = await fetch(entry.source, { signal: AbortSignal.timeout(30_000) })
    text = await response.text()
  } catch (error: any) {
    const why = error.cause?.code ?? error.cause?.message ?? error.message
    return { said: `could not fetch the page (${why})`, code: 2 }
  }

  if (response.status === 404) {
    return fixed
      ? { said: 'the page has moved (404)', code: 0 }
      : { said: 'the page has moved (404), look at it', code: 1 }
  }
  if (!response.ok) return { said: `could not fetch the page (HTTP ${response.status})`, code: 2 }

  const there = collapse(text).includes(collapse(entry.sentence))
  if (fixed) {
    return there
      ? { said: 'marked as fixed, but the sentence is in the docs, look at it', code: 1 }
      : { said: 'fixed, the sentence is not in the docs', code: 0 }
  }
  return there
    ? { said: 'still in the docs', code: 0 }
    : { said: 'gone since your last check, look at it', code: 1 }
}

const { positionals } = parseArgs({ allowPositionals: true })
const folders = positionals.length > 0 ? positionals : await entryFolders(entriesFolder)

let worst = 0
for (const folder of folders) {
  try {
    const entry = await loadEntry(folder)
    const { said, code } = await check(entry)
    console.log(`${entry.name}: ${said}`)
    worst = Math.max(worst, code)
  } catch (error: any) {
    console.error(error.message)
    worst = 2
  }
}
process.exitCode = worst
