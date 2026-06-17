const { defineConfig } = require('@playwright/test');

const e2ePort = process.env.E2E_PORT || '18080';
const baseURL = `http://127.0.0.1:${e2ePort}`;

module.exports = defineConfig({
  testDir: './tests/e2e/admins',
  testMatch: '**/*.spec.js',
  timeout: 30000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [
    ['list'],
    ['junit', { outputFile: 'test-results/admins-e2e-junit.xml' }],
    [
      'allure-playwright',
      {
        outputFolder: 'allure-results',
        detail: true,
        suiteTitle: false,
      },
    ],
  ],
  use: {
    baseURL,
    extraHTTPHeaders: {
      Accept: 'application/json',
    },
  },
  webServer: {
    command: 'node tests/e2e/admins/support/e2e-server.js',
    url: `${baseURL}/api/v1/admins`,
    timeout: 120000,
    reuseExistingServer: false,
    stdout: 'pipe',
    stderr: 'pipe',
    env: {
      E2E_PORT: e2ePort,
    },
  },
});
