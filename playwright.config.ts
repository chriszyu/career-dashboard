import { defineConfig, devices } from '@playwright/test'

const demoURL = 'http://127.0.0.1:4173/career-dashboard/'
const channel = process.env.CAREER_DASHBOARD_CHROME ? 'chrome' : undefined

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: { baseURL: demoURL, channel },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort --base /career-dashboard/',
    url: demoURL,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
})
