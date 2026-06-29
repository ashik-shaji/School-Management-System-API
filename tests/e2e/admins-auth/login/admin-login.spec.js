const { expect, test } = require('../support/apiTest');
const {
  adminPayload,
  cleanupUsersByEmail,
  describeBehavior,
  expectAdminResponseHasNoPassword,
  expectToken,
  loginAdmin,
  parseJson,
  signupAdmin,
  uniqueEmail,
} = require('../support/adminAuthSupport');

test('An existing admin can log in with valid credentials and receive an authentication token without the password being exposed.', async ({ api }) => {
  await describeBehavior('Login', 'An existing admin can log in with valid credentials and receive an authentication token without the password being exposed.');
  const password = 'Password123!';
  const payload = adminPayload({ email: uniqueEmail('login-valid'), name: 'Login Valid Admin', password });

  await test.step('Given an admin account exists with a known email and password', async () => {
    const { response } = await signupAdmin(api, payload);
    expect(response.status()).toBe(201);
  });

  let response;
  let body;
  await test.step('When the API client submits the matching email and password to the admin login endpoint', async () => {
    ({ body, response } = await loginAdmin(api, payload.email, password));
  });

  await test.step('Then the API returns success, an authentication token, the admin user details, and no password field in the response', async () => {
    expect(response.status()).toBe(200);
    expect(body.status).toBe('success');
    expect(expectToken(body)).toBeTruthy();
    expect(body.user.email).toBe(payload.email);
    expect(expectAdminResponseHasNoPassword(body)).toBeTruthy();
  });

  await test.step('Cleanup the created admin account', async () => {
    await cleanupUsersByEmail([payload.email]);
  });
});

test('The API rejects admin login when the password does not match the admin email.', async ({ api }) => {
  await describeBehavior('Login', 'The API rejects admin login when the password does not match the admin email.');
  const password = 'Password123!';
  const payload = adminPayload({ email: uniqueEmail('login-wrong-password'), name: 'Wrong Password Admin', password });

  await test.step('Given an admin account exists with a known email and password', async () => {
    const { response } = await signupAdmin(api, payload);
    expect(response.status()).toBe(201);
  });

  let response;
  let body;
  await test.step('When the API client submits the known email with an incorrect password', async () => {
    ({ body, response } = await loginAdmin(api, payload.email, 'WrongPassword123!'));
  });

  await test.step('Then the API returns unauthorized and does not return an authentication token', async () => {
    expect(response.status()).toBe(401);
    expect(body.token).toBeUndefined();
  });

  await test.step('Cleanup the created admin account', async () => {
    await cleanupUsersByEmail([payload.email]);
  });
});

test('The API rejects admin login when no admin exists for the submitted email address.', async ({ api }) => {
  await describeBehavior('Login', 'The API rejects admin login when no admin exists for the submitted email address.');
  const email = uniqueEmail('login-unknown');

  await test.step('Given no admin account exists for a unique email address', async () => {
    await cleanupUsersByEmail([email]);
  });

  let response;
  let body;
  await test.step('When the API client submits that email address with any password to the admin login endpoint', async () => {
    ({ body, response } = await loginAdmin(api, email, 'Password123!'));
  });

  await test.step('Then the API returns unauthorized and does not return an authentication token', async () => {
    expect(response.status()).toBe(401);
    expect(body.token).toBeUndefined();
  });
});

test('The API rejects admin login when the request omits required credentials.', async ({ api }) => {
  await describeBehavior('Login', 'The API rejects admin login when the request omits required credentials.');

  await test.step('Given no admin account setup is required', async () => {
    expect(true).toBeTruthy();
  });

  let missingEmailResponse;
  let missingEmailBody;
  let missingPasswordResponse;
  let missingPasswordBody;
  await test.step('When the API client submits a login request without an email or without a password', async () => {
    missingEmailResponse = await api.post('/api/v1/admins/login', {
      data: { password: 'Password123!' },
    });
    missingEmailBody = await parseJson(missingEmailResponse);
    missingPasswordResponse = await api.post('/api/v1/admins/login', {
      data: { email: uniqueEmail('login-missing-password') },
    });
    missingPasswordBody = await parseJson(missingPasswordResponse);
  });

  await test.step('Then the API returns a client error and does not return an authentication token', async () => {
    expect(missingEmailResponse.status()).toBe(400);
    expect(missingEmailBody.token).toBeUndefined();
    expect(missingPasswordResponse.status()).toBe(400);
    expect(missingPasswordBody.token).toBeUndefined();
  });
});
