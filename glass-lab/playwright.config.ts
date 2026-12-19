import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4183'
export default defineConfig({
  workers: 1,
  timeout: 60000,
  outputDir: 'test-results/checks',
  use: { baseURL, channel: process.env.BROWSER_CHANNEL ?? 'chrome', colorScheme: 'light',
    viewport: { width: 1366, height: 940 }, screenshot: 'only-on-failure' },
  globalSetup: './tests/preview.ts',
})
