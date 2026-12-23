import { expect, test } from 'vitest'
import { page } from 'vitest/browser'

function found(options) {
  const count = page.getByRole('button', options).elements().length
  console.log(`getByRole('button', ${JSON.stringify(options)}) found ${count}`)
  return count
}

test('getByRole with a name, nothing set under browser.locators', async () => {
  document.body.innerHTML = '<button>Click Me!</button>'

  expect(found({ name: 'Click Me!' })).toBe(1)

  // A part of the name, and the name in another case.
  expect(found({ name: 'Click' })).toBe(0)
  expect(found({ name: 'click me!' })).toBe(0)

  // The same two with `exact: false`.
  expect(found({ name: 'Click', exact: false })).toBe(1)
  expect(found({ name: 'click me!', exact: false })).toBe(1)

  // What a test would do with it.
  const error = await page.getByRole('button', { name: 'Click' }).click({ timeout: 1000 })
    .then(() => null, (reason) => reason)
  console.log(`click() on { name: 'Click' }: ${error?.message.split('\n')[0]}`)
  expect(error?.message).toMatch(/Timeout 1000ms exceeded/)
})
