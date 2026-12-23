import { execFile } from 'node:child_process'
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { after } from 'node:test'

export const root = join(import.meta.dirname, '..')

const made: string[] = []
after(async () => {
  for (const folder of made) await rm(folder, { recursive: true, force: true })
})

export async function scratch(): Promise<string> {
  await mkdir(join(root, '.tmp'), { recursive: true })
  const folder = await mkdtemp(join(root, '.tmp', 'test-'))
  made.push(folder)
  return folder
}

/** A private copy of the invented entry, so a test can change it. */
export async function kettle(fields: Record<string, unknown> = {}, name = 'kettle'): Promise<string> {
  const folder = join(await scratch(), name)
  await cp(join(root, 'test', 'fixtures', 'kettle'), folder, { recursive: true })
  if (Object.keys(fields).length > 0) await setFields(folder, fields)
  return folder
}

export async function setFields(folder: string, fields: Record<string, unknown>): Promise<void> {
  const file = join(folder, 'entry.json')
  const entry = JSON.parse(await readFile(file, 'utf8'))
  await writeFile(file, JSON.stringify({ ...entry, ...fields }, null, 2))
}

export type Ran = { code: number; out: string; err: string }

export function script(name: string, args: string[], env: NodeJS.ProcessEnv = process.env): Promise<Ran> {
  return new Promise((done) => {
    execFile(process.execPath, [join(root, 'scripts', name), ...args], { env }, (error, out, err) => {
      done({ code: error ? Number(error.code) : 0, out, err })
    })
  })
}
