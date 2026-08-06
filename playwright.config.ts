import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results/artifacts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: { baseURL: 'http://localhost:5173', trace: 'retain-on-failure', screenshot: 'only-on-failure', video: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    { command: 'npm --prefix backend run e2e:server', url: 'http://127.0.0.1:4000/api/health', timeout: 120_000, reuseExistingServer: false, env: { NODE_ENV: 'development', MONGODB_URI: 'mongodb://127.0.0.1:27017/fabricflow-e2e-bootstrap', JWT_ACCESS_SECRET: 'e2e-access-secret-placeholder-0000000000', JWT_REFRESH_SECRET: 'e2e-refresh-secret-placeholder-000000000', CLIENT_URL: 'http://localhost:5173', API_RATE_LIMIT: '10000', AUTH_RATE_LIMIT: '1000', HF_TOKEN: '' } },
    { command: 'npm --prefix frontend run dev -- --host localhost', url: 'http://localhost:5173', timeout: 60_000, reuseExistingServer: false },
  ],
});
