import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    snapshotEnvironment: process.env.SNAPSHOT_ENV,
  },
})
