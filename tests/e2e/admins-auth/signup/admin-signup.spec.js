const { expect, test } = require('../support/apiTest');
const {
  adminPayload,
  cleanupUsersByEmail,
  describeBehavior,
  expectAdminResponseHasNoPassword,
  expectToken,
  parseJson,
  signupAdmin,
  uniqueEmail,
} = require('../support/adminAuthSupport');

test('A new admin can sign up with valid details and receive an admin account token without the password being exposed.', async ({ api }) => {
  await describeBehavior('Signup', 'A new admin can sign up with valid details and receive an admin account token without the password being exposed.');
  const payload = adminPayload({ email: uniqueEmail('signup-valid'), name: 'Signup Valid Admin' });

  await test.step('Given no admin account exists with the signup email address', async () => {
    await cleanupUsersByEmail([payload.email]);
  });

  let response;
  let body;
  await test.step('When an anonymous API client submits a valid admin signup request with matching password confirmation', async () => {
    ({ body, response } = await signupAdmin(api, payload));
  });

  await test.step('Then the API returns created success, an authentication token, an admin user with role admin, and no password field in the response', async () => {
    expect(response.status()).toBe(201);
    expect(body.status).toBe('success');
    expect(expectToken(body)).toBeTruthy();
    expect(body.user.email).toBe(payload.email);
    expect(body.user.role).toBe('admin');
    expect(expectAdminResponseHasNoPassword(body)).toBeTruthy();
  });

  await test.step('Cleanup the created admin account', async () => {
    await cleanupUsersByEmail([payload.email]);
  });
});

test('The API rejects a second admin signup that reuses an existing admin email address.', async ({ api }) => {
  await describeBehavior('Signup', 'The API rejects a second admin signup that reuses an existing admin email address.');
  const payload = adminPayload({ email: uniqueEmail('signup-duplicate'), name: 'Duplicate Admin' });

  await test.step('Given an admin account already exists for a known email address', async () => {
    const { response } = await signupAdmin(api, payload);
    expect(response.status()).toBe(201);
  });

  let response;
  let body;
  await test.step('When an anonymous API client submits another signup request with the same email address', async () => {
    response = await api.post('/api/v1/admins/signup', { data: payload });
    body = await parseJson(response);
  });

  await test.step('Then the API returns a client error and does not return a new authentication token', async () => {
    expect(response.status()).toBe(400);
    expect(body.token).toBeUndefined();
  });

  await test.step('Cleanup the created admin account', async () => {
    await cleanupUsersByEmail([payload.email]);
  });
});

test('The API rejects admin signup when the email address is not a valid email format.', async ({ api }) => {
  await describeBehavior('Signup', 'The API rejects admin signup when the email address is not a valid email format.');
  const payload = adminPayload({ email: 'not-an-email', name: 'Invalid Email Admin' });

  await test.step('Given no admin account is needed for the invalid email request', async () => {
    expect(payload.email).toBe('not-an-email');
  });

  let response;
  let body;
  await test.step('When an anonymous API client submits an admin signup request with an invalid email format', async () => {
    response = await api.post('/api/v1/admins/signup', { data: payload });
    body = await parseJson(response);
  });

  await test.step('Then the API returns a validation error and no admin account token is issued', async () => {
    expect(response.status()).toBe(400);
    expect(body.token).toBeUndefined();
  });
});

test('The API rejects admin signup when the password does not meet the minimum length requirement.', async ({ api }) => {
  await describeBehavior('Signup', 'The API rejects admin signup when the password does not meet the minimum length requirement.');
  const payload = adminPayload({
    email: uniqueEmail('signup-short-password'),
    name: 'Short Password Admin',
    password: '12345',
    passwordConfirm: '12345',
  });

  await test.step('Given a unique admin email address is available', async () => {
    await cleanupUsersByEmail([payload.email]);
  });

  let response;
  let body;
  await test.step('When an anonymous API client submits an admin signup request with a password shorter than six characters', async () => {
    response = await api.post('/api/v1/admins/signup', { data: payload });
    body = await parseJson(response);
  });

  await test.step('Then the API returns a validation error and no admin account token is issued', async () => {
    expect(response.status()).toBe(400);
    expect(body.token).toBeUndefined();
  });
});

test('The API rejects admin signup when password confirmation does not match the password.', async ({ api }) => {
  await describeBehavior('Signup', 'The API rejects admin signup when password confirmation does not match the password.');
  const payload = adminPayload({
    email: uniqueEmail('signup-mismatch'),
    name: 'Mismatch Admin',
    password: 'Password123!',
    passwordConfirm: 'Different123!',
  });

  await test.step('Given a unique admin email address is available', async () => {
    await cleanupUsersByEmail([payload.email]);
  });

  let response;
  let body;
  await test.step('When an anonymous API client submits an admin signup request with different password and confirmation values', async () => {
    response = await api.post('/api/v1/admins/signup', { data: payload });
    body = await parseJson(response);
  });

  await test.step('Then the API returns a validation error and no admin account token is issued', async () => {
    expect(response.status()).toBe(400);
    expect(body.token).toBeUndefined();
  });
});

test('The admin signup API does not allow a client to create an account with a non-admin role.', async ({ api }) => {
  await describeBehavior('Signup', 'The admin signup API does not allow a client to create an account with a non-admin role.');
  const payload = adminPayload({
    email: uniqueEmail('signup-role'),
    name: 'Role Guard Admin',
    role: 'teacher',
  });

  await test.step('Given a unique account email address is available', async () => {
    await cleanupUsersByEmail([payload.email]);
  });

  let response;
  let body;
  await test.step('When an anonymous API client submits an admin signup request that asks for a non-admin role', async () => {
    response = await api.post('/api/v1/admins/signup', { data: payload });
    body = await parseJson(response);
  });

  await test.step('Then the API rejects the request or otherwise prevents a non-admin role from being created through the admin signup endpoint', async () => {
    expect([201, 400]).toContain(response.status());
    if (response.status() === 201) {
      expect(body.user.role).toBe('admin');
      expect(expectToken(body)).toBeTruthy();
    } else {
      expect(body.token).toBeUndefined();
    }
  });

  await test.step('Cleanup any account created for the role guard request', async () => {
    await cleanupUsersByEmail([payload.email]);
  });
});
