// Starts the built app, raises the counter to 3, reloads through reloadNuxtApp and reads it again.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright-core'

const port = 4000 + Math.floor(Math.random() * 1000)
const url = `http://127.0.0.1:${port}/`
const server = spawn(process.execPath, ['.output/server/index.mjs'], {
  env: { ...process.env, HOST: '127.0.0.1', PORT: String(port) },
  stdio: 'ignore',
})
const browser = await chromium.launch()

/** Clicks one of the two reload buttons in a new page. */
async function reload(button, call) {
  const page = await browser.newPage()
  // Report every sessionStorage key that gets written.
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      console.log(`written: ${key}`)
      return setItem.call(this, key, value)
    }
  })
  const written = []
  page.on('console', (message) => {
    if (message.text().startsWith('written: nuxt:')) written.push(message.text().slice(9))
  })
  await page.goto(url)
  for (let i = 0; i < 3; i++) await page.click('#add')
  const before = await page.textContent('#count')
  await Promise.all([page.waitForEvent('load'), page.click(button)])
  await page.waitForSelector('#count')
  await page.waitForTimeout(500)
  const after = await page.textContent('#count')
  await page.close()
  console.log(`${call}: count before ${before}, after ${after}; sessionStorage keys written: ${written.join(', ')}`)
  return { before, after, written }
}

try {
  for (let i = 0; i < 50; i++) {
    if (await fetch(url).catch(() => null)) break
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  assert.deepEqual(await reload('#default', 'reloadNuxtApp()'), {
    before: '3', after: '0', written: ['nuxt:reload'],
  })
  assert.deepEqual(await reload('#persist', 'reloadNuxtApp({ persistState: true })'), {
    before: '3', after: '3', written: ['nuxt:reload', 'nuxt:reload:state'],
  })
} finally {
  await browser.close()
  server.kill()
}
