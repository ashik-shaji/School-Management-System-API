const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: '.',
  testMatch: ['tests/e2e/**/*.spec.js'],
  timeout: 45000,
  expect: {
    timeout: 5000,
  },
  fullyParallel: false,
  workers: 1,
  reporter: [
    ['list'],
    ['junit', { outputFile: 'test-results/admins-auth-junit.xml' }],
    ['allure-playwright', { resultsDir: 'allure-results', detail: true }],
  ],
  use: {
    extraHTTPHeaders: {
      Accept: 'application/json',
    },
  },
});
