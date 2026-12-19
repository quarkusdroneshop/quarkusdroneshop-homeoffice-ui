import { defineConfig, devices } from '@playwright/test';

// E2E_BASE_URL を指定すると、デプロイ済みのアプリ (OpenShift の Route) に対して実行する (Pipeline)。
// 指定しないときは、ローカルの dev サーバーを起動して実行する (E2E_PORT で、ポートを変えられる)。
const remoteBaseUrl = process.env.E2E_BASE_URL;
const localPort = process.env.E2E_PORT || '8080';
const localBaseUrl = `http://localhost:${localPort}`;

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  retries: 1,
  reporter: [
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'test-results/playwright-results.json' }],
    ['list'],
  ],
  use: {
    baseURL: remoteBaseUrl || localBaseUrl,
    ignoreHTTPSErrors: true,
    headless: true,
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // E2E 実行前に dev サーバーを起動 (既存サーバーがあれば再利用)。デプロイ済みのアプリを使うときは、起動しない
  webServer: remoteBaseUrl
    ? undefined
    : {
        command: 'npm run start:dev',
        url: localBaseUrl,
        env: { PORT: localPort },
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
