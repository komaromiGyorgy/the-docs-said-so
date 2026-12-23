export default defineNuxtConfig({
  compatibilityDate: '2026-12-23',
  experimental: {
    // The page calls the restoring part opt-in, so it is turned on here.
    restoreState: true,
  },
})
