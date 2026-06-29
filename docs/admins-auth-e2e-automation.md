# Admins/Auth Backend API E2E Automation

## Suite Selection

The repository has no existing backend E2E framework. Playwright API was selected because this is a Node.js API project and Playwright can exercise HTTP requests directly while producing machine-readable and Allure-compatible results.

The suite starts the Express app through a real local HTTP listener and connects it to an isolated MongoDB memory server. Tests do not call controllers or services directly. Direct database access is limited to cleanup because the public API does not expose admin or teacher delete endpoints.

## Reporting

Allure is configured through the Playwright reporter in `playwright.config.js`.

Commands:

```bash
npm run test:e2e:admins-auth
npm run allure:generate
npm run allure:open
```

All generated tests publish:

- the reviewed behavior statement as the test name and Allure description
- `Given ...`, `When ...`, `Then ...`, and `Cleanup ...` steps through Playwright `test.step`
- suite/story labels for `Admins/auth` and the relevant sub-module

## Known App Issues Preserved As Intended Contracts

The tests keep intended public behavior rather than accepting current defects as passing contracts.

- `GET /api/v1/admins/:id` appears to return the authenticated admin instead of the requested path id.
- `PATCH /api/v1/admins/updateMyPassword` appears to have inconsistent request fields between validation and controller logic.
