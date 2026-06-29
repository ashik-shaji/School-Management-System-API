# Admins/Auth PR Split Plan

Target branch: `main`

## Foundation PR

Branch: `test/admins-auth-foundation`

Scope:
- Playwright API E2E harness
- Allure reporter and report scripts
- MongoDB memory-server isolated API fixture
- E2E support helpers
- scenario/review documentation
- generated report/result directories ignored from Git

Test count:
- 0 backend E2E test executions

## PR 1: Signup And Login

Branch: `test/admins-auth-signup-login`

Scope:
- Signup behavior scenarios
- Login behavior scenarios

Test count:
- 10 backend E2E test executions

Files:
- `tests/e2e/admins-auth/signup/admin-signup.spec.js`
- `tests/e2e/admins-auth/login/admin-login.spec.js`

## PR 2: Protected Access And Profile

Branch: `test/admins-auth-access-profile`

Scope:
- protected admin access behavior scenarios
- admin profile lookup/update behavior scenarios

Test count:
- 9 backend E2E test executions

Files:
- `tests/e2e/admins-auth/protected-access/admin-access.spec.js`
- `tests/e2e/admins-auth/profile/admin-profile.spec.js`

## PR 3: Password Update

Branch: `test/admins-auth-password`

Scope:
- admin password update behavior scenarios
- token rotation behavior scenario

Test count:
- 4 backend E2E test executions

Exception:
- This PR is below the 8-10 target because password update is a distinct sub-module with four reviewed scenarios and the tests intentionally document one concentrated known app issue. Combining it with another PR would make the review less focused.

Files:
- `tests/e2e/admins-auth/password/admin-password.spec.js`

## Merge-Union Verification

Create `test/admins-auth-merge-verify` in the same repository, merge:

1. `test/admins-auth-foundation`
2. `test/admins-auth-signup-login`
3. `test/admins-auth-access-profile`
4. `test/admins-auth-password`

Then run:

```bash
npm run test:e2e:admins-auth
npm run allure:generate
```

Local verification also includes JUnit result parsing, Allure step validation, and a behavior-assertion scan before PR creation.
