// Stands in for `claude -p`, so the tests need no account. It writes down how it was called.
import { appendFileSync, mkdirSync, readdirSync, readFileSync, rmdirSync } from 'node:fs'

const args = process.argv.slice(2)
const prompt = readFileSync(0, 'utf8')
const model = args[args.indexOf('--model') + 1]
const lock = `${process.env.FAKE_LOG}.running`

let alone = true
try {
  mkdirSync(lock)
} catch {
  alone = false
}
await new Promise((done) => setTimeout(done, 20))
appendFileSync(process.env.FAKE_LOG, `${JSON.stringify({
  args,
  prompt,
  alone,
  cwd: process.cwd(),
  files: readdirSync('.'),
  memory: process.env.CLAUDE_CODE_DISABLE_AUTO_MEMORY,
  instructions: process.env.CLAUDE_CODE_DISABLE_CLAUDE_MDS,
})}\n`)
if (alone) rmdirSync(lock)

if (process.env.FAKE_FAIL === model) {
  process.stderr.write('usage limit reached\n')
  process.exit(1)
}

const id = `claude-${model}-9-9`
const answer = process.env.FAKE_ANSWER ?? (
  !prompt.includes('# Kettle') ? 'Yes, as far as I remember.'
  : prompt.includes('starts by itself') ? '**Yes**, it starts by itself.'
  : 'No, it waits for you.'
)

process.stdout.write(JSON.stringify({
  is_error: process.env.FAKE_ERROR === model,
  result: process.env.FAKE_ERROR === model ? 'overloaded' : answer,
  modelUsage: {
    'claude-side-1-0': { outputTokens: 4 },
    [id]: { outputTokens: 40 },
  },
}))
