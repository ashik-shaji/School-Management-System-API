# Admins API E2E PR Split Plan

Project: School Management System API

Module: Admins

## Branches

| Branch | Target | Scope | Test Count |
| --- | --- | --- | --- |
| `test/admins-foundation` | `main` | Playwright API harness, Allure reporting, E2E server support, reviewed scenario artifacts | 0 |
| `test/admins-signup-login` | `test/admins-foundation` | Signup and Login API E2E behaviors | 8 |
| `test/admins-profile-password` | `test/admins-foundation` | Profile Update and Password Update API E2E behaviors | 9 |
| `test/admins-access-read` | `test/admins-foundation` | Authorization, Admin List, and Admin Profile API E2E behaviors | 6 |

## Split Notes

The reviewed workbook contains 23 valid backend E2E tests. Keeping all test files grouped by sub-module makes exact 8-10 sizing impossible because 23 cannot be evenly partitioned into only 8-10 test PRs and the access/read group contains 6 approved tests. The split keeps files intact and uses one below-range exception rather than slicing a sub-module across branches.

## Current Verification

Current full-suite verification produces 23 executions: 21 passing, 2 failing. The two failing tests document existing API behavior mismatches:

- Old admin tokens remain authorized after a password change.
- Duplicate admin email profile updates return a 500 server error instead of a client error.
