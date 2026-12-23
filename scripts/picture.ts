/**
 * Draws docs/opus.svg, the picture at the top of the README: what one model answered to one question, try by try.
 *
 *   node scripts/picture.ts [--check]
 *
 * --check writes nothing and exits 1 when the picture is out of date.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { entriesFolder, loadEntry, modelName, models, variants, type Variant } from './entry.ts'

const file = join(import.meta.dirname, '..', 'docs', 'opus.svg')
const labels: Record<Variant, string> = {
  'no page': 'From memory, without the docs',
  'as it is': 'After reading the docs page',
  'corrected': 'After reading it with one sentence fixed',
}
const [margin, size, gap, rowHeight, top] = [20, 26, 7, 72, 78]

const { answers } = await loadEntry(join(entriesFolder, 'nuxt-alias-in-layers'))
const model = models(answers).find((id) => id.includes('opus'))!

const rows = variants.map((page, i) => {
  const y = top + i * rowHeight
  // The right ones first, so that they can be counted at a glance.
  const tries = answers.filter((row) => row.model === model && row.page === page && row.right !== null)
    .map((row) => row.right).sort((a, b) => Number(b) - Number(a))
  const marks = tries.map((right, n) => {
    const x = margin + n * (size + gap)
    return right
      ? `<rect x="${x}" y="${y + 10}" width="${size}" height="${size}" rx="5" fill="#257de0"/><path d="M${x + 7.5} ${y + 23.5}l4 4 7.5-8.5" stroke="#fff"/>`
      : `<rect x="${x + 1}" y="${y + 11}" width="${size - 2}" height="${size - 2}" rx="4" stroke="#dc3c3d"/><path d="M${x + 9} ${y + 19}l8 8m0-8l-8 8" stroke="#dc3c3d"/>`
  }).join('')
  const right = tries.filter(Boolean).length
  return `<text x="${margin}" y="${y}">${labels[page]}</text>
<g fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${marks}</g>
<text x="${margin + tries.length * (size + gap) + 8}" y="${y + 30}" font-size="19" font-weight="700">${right} of ${tries.length}</text>`
})

const height = top + variants.length * rowHeight - 14
const picture = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="${height}" viewBox="0 0 480 ${height}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="15" fill="#191919">
<rect width="480" height="${height}" fill="#fff"/>
<text x="${margin}" y="32" font-size="17" font-weight="700">Same question, ${modelName(model)}, ten tries each</text>
${rows.join('\n')}
</svg>
`

const was = await readFile(file, 'utf8').catch(() => '')
if (process.argv.includes('--check')) {
  if (was !== picture) {
    console.error('docs/opus.svg is out of date, run: npm run table')
    process.exitCode = 1
  }
} else if (was !== picture) {
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, picture)
}
