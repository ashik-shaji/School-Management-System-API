const { expect, test } = require('@playwright/test');

const {
  annotateBehavior,
  attachHttpEvidence,
  cleanupAdminsByEmail,
  createAuthenticatedAdmin,
  loginAdmin,
  responseBody,
} = require('./support/admin-api');

test('An existing admin can log in with valid credentials and receive a bearer token without the password being exposed.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'An existing admin can log in with valid credentials and receive a bearer token without the password being exposed.',
    subModule: 'Login',
    priority: 'Critical',
  });

  const adminEmails = [];
  let existingAdmin;
  let loginResponse;
  let loginBody;

  try {
    await test.step('Given an admin account exists with a known email address and password.', async () => {
      existingAdmin = await createAuthenticatedAdmin(request, 'login.valid');
      adminEmails.push(existingAdmin.payload.email);
      expect(existingAdmin.response.status()).toBe(201);
    });

    await test.step('When the API client sends POST /api/v1/admins/login with the valid email and password.', async () => {
      loginResponse = await loginAdmin(request, existingAdmin.payload.email, existingAdmin.payload.password);
      loginBody = await responseBody(loginResponse);
    });

    await test.step('Then the API responds with 200, status success, an authentication token, and a user object that does not include the password.', async () => {
      await attachHttpEvidence('admin login response', {
        status: loginResponse.status(),
        body: loginBody,
      });

      expect(loginResponse.status()).toBe(200);
      expect(loginBody.status).toBe('success');
      expect(loginBody.token).toEqual(expect.any(String));
      expect(loginBody.user).toEqual(
        expect.objectContaining({
          email: existingAdmin.payload.email,
          role: 'admin',
        })
      );
      expect(loginBody.user.password).toBeUndefined();
    });
  } finally {
    await test.step('Cleanup created admin account.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});

test('The API rejects admin login requests that do not include both email and password.', async ({ request }) => {
  await annotateBehavior({
    behavior: 'The API rejects admin login requests that do not include both email and password.',
    subModule: 'Login',
    priority: 'High',
  });

  const responses = [];

  await test.step('Given an admin login request is missing the email, password, or both.', async () => {
    responses.push({ label: 'missing password', payload: { email: 'missing-password@example.com' } });
    responses.push({ label: 'missing email', payload: { password: 'ValidPass123' } });
    responses.push({ label: 'missing both', payload: {} });
  });

  await test.step('When the API client sends POST /api/v1/admins/login with the incomplete credentials.', async () => {
    for (const item of responses) {
      const response = await request.post('/api/v1/admins/login', { data: item.payload });
      item.response = response;
      item.body = await responseBody(response);
    }
  });

  await test.step('Then the API responds with 400 and a message requiring valid email and password.', async () => {
    await attachHttpEvidence('missing login credentials responses', {
      responses: responses.map((item) => ({
        label: item.label,
        status: item.response.status(),
        body: item.body,
      })),
    });

    responses.forEach((item) => {
      expect(item.response.status()).toBe(400);
      expect(item.body.message).toContain('Please provide valid email and password');
    });
  });
});

test('The API rejects admin login requests when the email is unknown or the password is incorrect.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'The API rejects admin login requests when the email is unknown or the password is incorrect.',
    subModule: 'Login',
    priority: 'High',
  });

  const adminEmails = [];
  const responses = [];
  let existingAdmin;

  try {
    await test.step('Given an admin account exists and the API client has either an unknown email or the wrong password.', async () => {
      existingAdmin = await createAuthenticatedAdmin(request, 'login.invalid');
      adminEmails.push(existingAdmin.payload.email);
      expect(existingAdmin.response.status()).toBe(201);
      responses.push({
        label: 'wrong password',
        email: existingAdmin.payload.email,
        password: 'WrongPass123',
      });
      responses.push({
        label: 'unknown email',
        email: 'unknown.admin@example.com',
        password: existingAdmin.payload.password,
      });
    });

    await test.step('When the API client sends POST /api/v1/admins/login with invalid credentials.', async () => {
      for (const item of responses) {
        const response = await loginAdmin(request, item.email, item.password);
        item.response = response;
        item.body = await responseBody(response);
      }
    });

    await test.step('Then the API responds with 401 and a generic invalid email or password message without issuing a token.', async () => {
      await attachHttpEvidence('invalid login responses', {
        responses: responses.map((item) => ({
          label: item.label,
          status: item.response.status(),
          body: item.body,
        })),
      });

      responses.forEach((item) => {
        expect(item.response.status()).toBe(401);
        expect(item.body.message).toContain('Invalid email or password');
        expect(item.body.token).toBeUndefined();
      });
    });
  } finally {
    await test.step('Cleanup created admin account.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});
