/**
 * Asks Claude Code the entry's question three ways: without the page, with the page as it is, and with
 * the sentence corrected.
 *
 *   node scripts/ask.ts <entry> [--runs 10] [--models haiku,sonnet,opus]
 *
 * Exit 0: every run answered. 1: a run failed. 2: nothing was asked.
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { correctedPage, entriesFolder, loadEntry, variants, type Answer, type Entry, type Variant } from './entry.ts'

const usage = 'usage: node scripts/ask.ts <entry> [--runs 10] [--models haiku,sonnet,opus]'

const withPage = 'You are a coding agent. You are given a documentation page and then a question.'
const withoutPage = 'You are a coding agent. You are given a question.'

type Reply = { model: string; answer: string } | { model?: undefined; failed: string }

function readArgs() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      runs: { type: 'string', default: '10' },
      models: { type: 'string', default: 'haiku,sonnet,opus' },
    },
  })
  const runs = Number(values.runs)
  const models = [...new Set(values.models.split(',').map((model) => model.trim()).filter(Boolean))]
  if (positionals.length !== 1 || !Number.isInteger(runs) || runs < 1 || models.length === 0) {
    throw new Error('bad arguments')
  }
  const [name] = positionals as [string]
  const known = join(entriesFolder, name)
  return { folder: existsSync(known) ? known : name, runs, models }
}

/** The id of the model that answered. Claude Code may also list a small model it used on the side. */
function modelId(used: Record<string, { outputTokens?: number }>, asked: string): string {
  const ids = Object.keys(used)
  const busiest = [...ids].sort((a, b) => (used[b]?.outputTokens ?? 0) - (used[a]?.outputTokens ?? 0))[0]
  return ids.find((id) => id === asked) ?? ids.find((id) => id.split('-').includes(asked)) ?? busiest ?? asked
}

function claude(model: string, systemPrompt: string, prompt: string, cwd: string): Promise<Reply> {
  const args = [
    '-p',
    '--model', model,
    '--tools', '',
    '--strict-mcp-config',
    '--disable-slash-commands',
    '--setting-sources', '',
    '--no-session-persistence',
    '--output-format', 'json',
    '--system-prompt', systemPrompt,
  ]
  // Keeps what is on this machine (memory, CLAUDE.md files, its paths and date) away from the model.
  const env = {
    ...process.env,
    CLAUDE_CODE_DISABLE_AUTO_MEMORY: '1',
    CLAUDE_CODE_DISABLE_CLAUDE_MDS: '1',
    CLAUDE_CODE_DISABLE_ENVIRONMENT_INFO: '1',
    CLAUDE_CODE_DISABLE_CURRENT_DATE: '1',
  }

  return new Promise((done, abort) => {
    const child = spawn('claude', args, { cwd, env })
    // Our own timer: on Node 22 the `timeout` option of spawn keeps running when claude cannot be started.
    let late = false
    const timer = setTimeout(() => {
      late = true
      child.kill()
    }, 180_000)
    let out = ''
    let err = ''
    child.stdout.setEncoding('utf8').on('data', (chunk) => (out += chunk))
    child.stderr.setEncoding('utf8').on('data', (chunk) => (err += chunk))
    child.on('error', (error: NodeJS.ErrnoException) => {
      clearTimeout(timer)
      abort(error.code === 'ENOENT' ? new Error('claude (Claude Code) was not found on PATH') : error)
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      let reply: any
      try {
        reply = JSON.parse(out)
      } catch {
        reply = undefined
      }
      const answer = typeof reply?.result === 'string' ? reply.result.trim() : ''
      if (code === 0 && answer && !reply.is_error) {
        return done({ model: modelId(reply.modelUsage ?? {}, model), answer })
      }
      const why = late ? 'no answer in 180 seconds' : err.trim() || answer || `claude exited with ${code}`
      done({ failed: why.split('\n')[0]!.slice(0, 200) })
    })
    child.stdin.on('error', () => {})
    child.stdin.end(prompt)
  })
}

/** Right when the first word is the right one. Markdown marks and quotes before it do not count. */
function judge(answer: string, startsWith: string): boolean {
  return new RegExp(`^[^A-Za-z]*${startsWith}\\b`).test(answer)
}

async function ask(entry: Entry, runs: number, models: string[]): Promise<number> {
  const pages: Record<Variant, string | null> = {
    'no page': null,
    'as it is': entry.pageText,
    corrected: correctedPage(entry),
  }
  const date = new Date().toISOString().slice(0, 10)
  const rows: (Answer & { asked: string })[] = []
  const ids = new Map<string, string>()
  const empty = await mkdtemp(join(tmpdir(), 'ask-'))

  try {
    for (const asked of models) {
      for (const page of variants) {
        const text = pages[page]
        for (let run = 1; run <= runs; run++) {
          const reply = text === null
            ? await claude(asked, withoutPage, entry.question, empty)
            : await claude(asked, withPage, `${text}\n${entry.question}`, empty)
          const row = { asked, model: asked, page, run, date }
          if (reply.model === undefined) {
            rows.push({ ...row, answer: null, right: null })
            console.log(`${asked}, ${page}, run ${run}: failed (${reply.failed})`)
          } else {
            ids.set(asked, reply.model)
            const right = judge(reply.answer, entry.startsWith)
            rows.push({ ...row, model: reply.model, answer: reply.answer, right })
            console.log(`${asked}, ${page}, run ${run}: ${right ? 'right' : 'wrong'}. ${reply.answer.replace(/\s+/g, ' ')}`)
          }
        }
      }
    }
  } finally {
    await rm(empty, { recursive: true, force: true })
  }

  if (ids.size === 0) {
    console.error('no run succeeded, answers.json is unchanged')
    return 1
  }

  // A failed run does not say which model it reached, so it takes the id the other runs gave.
  const fresh: Answer[] = rows.map(({ asked, model, page, run, answer, right }) => (
    { model: ids.get(asked) ?? model, page, run, answer, right, date }
  ))
  const replaced = new Set([...fresh.map((row) => row.model), ...ids.keys()])
  const kept = entry.answers.filter((row) => !replaced.has(row.model))
  await writeFile(join(entry.folder, 'answers.json'), `${JSON.stringify([...kept, ...fresh], null, 2)}\n`)

  console.log('')
  for (const model of new Set(fresh.map((row) => row.model))) {
    for (const page of variants) {
      const of = fresh.filter((row) => row.model === model && row.page === page)
      const failed = of.filter((row) => row.right === null).length
      const right = of.filter((row) => row.right === true).length
      console.log(`${model}, ${page === 'no page' ? page : `page ${page}`}: ${right} of ${of.length - failed} right${failed ? `, ${failed} failed` : ''}`)
    }
  }
  return fresh.some((row) => row.right === null) ? 1 : 0
}

let args: ReturnType<typeof readArgs> | undefined
try {
  args = readArgs()
} catch {
  console.error(usage)
  process.exitCode = 2
}

if (args) {
  try {
    process.exitCode = await ask(await loadEntry(args.folder), args.runs, args.models)
  } catch (error: any) {
    console.error(error.message)
    process.exitCode = 2
  }
}
