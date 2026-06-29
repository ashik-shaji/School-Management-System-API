# Admins/Auth API E2E Discovery

Project: School Management System API

Module: Admins/auth

## Module Map

Module:
Admins/auth

Sub-modules:
Admin signup, admin login, protected admin access, role restriction, admin profile lookup, admin profile update, admin password update.

Roles:
Anonymous users can call admin signup and login. Authenticated admins can call admin-only admin endpoints. Teacher and student tokens are authenticated but must be denied from admin-only endpoints.

Important APIs:
- `POST /api/v1/admins/signup`
- `POST /api/v1/admins/login`
- `GET /api/v1/admins`
- `GET /api/v1/admins/:id`
- `PATCH /api/v1/admins/updateAdmin`
- `PATCH /api/v1/admins/updateMyPassword`

Domain entities:
`Admin` is the primary entity. Teacher and student tokens are useful supporting data for role-restriction scenarios.

State transitions:
Signup creates an admin account and returns an auth token. Login returns a fresh token for valid credentials. Profile update changes the authenticated admin's public profile fields. Password update should rotate credentials and return a fresh token.

Side effects:
Signup and password update set a signed auth cookie and return a token. Passwords are hashed and must not appear in public API responses.

External dependencies:
MongoDB via Mongoose, JWT signing with `JWT_SECRET_KEY`, and runtime environment values from `config.env`.

High-risk paths:
The public signup endpoint creates admin users. The `GET /api/v1/admins/:id` controller currently reads the authenticated admin rather than the path id. The password-update validation schema currently expects `password`/`passwordConfirm` while the controller expects `oldPassword`/`newPassword`, so the intended password-change scenarios may expose an application defect.

Existing reusable test setup:
No committed backend E2E framework, fixtures, Allure setup, CI workflow, or test environment config was found. A later implementation phase should add a black-box API suite, likely under `tests/e2e/admins-auth`, and run against an isolated MongoDB database.

## Harness Direction For Later Automation

This repo is a Node/Express API with no existing E2E framework. For the implementation phase, Playwright API tests are the likely best fit because they can exercise HTTP APIs directly from the Node project and integrate with Allure reporting. Each future test should expose the behavior statement and Given/When/Then steps in Allure.
