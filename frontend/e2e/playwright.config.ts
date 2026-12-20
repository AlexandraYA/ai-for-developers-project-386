import path from 'node:path'
import { defineConfig, devices } from '@playwright/test'
import { ownerCredentials } from './owner.ts'

const repoRoot = path.resolve(import.meta.dirname, '..', '..')
const frontendDir = path.resolve(import.meta.dirname, '..')
const owner = ownerCredentials()

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'mise exec -- go -C backend run .',
      cwd: repoRoot,
      url: 'http://localhost:8080/api/health',
      env: { OWNER_LOGIN: owner.login, OWNER_PASSWORD: owner.password },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: 'mise exec -- yarn dev --strictPort',
      cwd: frontendDir,
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
})
