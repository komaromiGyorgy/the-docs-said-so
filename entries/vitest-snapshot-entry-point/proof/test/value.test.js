import { expect, test } from 'vitest'

test('writes a snapshot', () => {
  expect({ answer: 42 }).toMatchSnapshot()
})
