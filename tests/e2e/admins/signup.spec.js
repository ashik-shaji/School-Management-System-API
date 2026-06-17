const { expect, test } = require('@playwright/test');

const {
  adminPayload,
  annotateBehavior,
  attachHttpEvidence,
  authHeaders,
  cleanupAdminsByEmail,
  createAuthenticatedAdmin,
  findAdminsByEmail,
  responseBody,
  signupAdmin,
} = require('./support/admin-api');

test('A new admin can sign up with valid details and receives an authentication token without the password being exposed.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'A new admin can sign up with valid details and receives an authentication token without the password being exposed.',
    subModule: 'Signup',
    priority: 'Critical',
  });

  const adminEmails = [];
  let payload;
  let signupResponse;
  let signupBody;

  try {
    await test.step('Given a unique admin name, email, password, and matching password confirmation are prepared.', async () => {
      payload = adminPayload('signup.valid');
      adminEmails.push(payload.email);
    });

    await test.step('When the API client sends POST /api/v1/admins/signup with the valid signup payload.', async () => {
      signupResponse = await signupAdmin(request, payload);
      signupBody = await responseBody(signupResponse);
    });

    await test.step('Then the API responds with 201, status success, an authentication token, and a user object with role admin and no password or password confirmation fields.', async () => {
      await attachHttpEvidence('signup response', {
        method: 'POST',
        path: '/api/v1/admins/signup',
        status: signupResponse.status(),
        body: signupBody,
      });

      expect(signupResponse.status()).toBe(201);
      expect(signupBody.status).toBe('success');
      expect(signupBody.token).toEqual(expect.any(String));
      expect(signupBody.user).toEqual(
        expect.objectContaining({
          email: payload.email,
          name: payload.name,
          role: 'admin',
        })
      );
      expect(signupBody.user.password).toBeUndefined();
      expect(signupBody.user.passwordConfirm).toBeUndefined();
    });
  } finally {
    await test.step('Cleanup created admin account.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});

test('The API rejects a second admin signup that uses an email address already registered to another admin.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'The API rejects a second admin signup that uses an email address already registered to another admin.',
    subModule: 'Signup',
    priority: 'High',
  });

  const adminEmails = [];
  let existingAdmin;
  let duplicateResponse;
  let duplicateBody;
  let listResponse;
  let listBody;

  try {
    await test.step('Given an admin already exists with a known email address.', async () => {
      existingAdmin = await createAuthenticatedAdmin(request, 'signup.duplicate');
      adminEmails.push(existingAdmin.payload.email);
      expect(existingAdmin.response.status()).toBe(201);
    });

    await test.step('When the API client sends POST /api/v1/admins/signup with the same email address.', async () => {
      duplicateResponse = await signupAdmin(request, existingAdmin.payload);
      duplicateBody = await responseBody(duplicateResponse);
    });

    await test.step('Then the API responds with a client error and does not create another admin account with that email.', async () => {
      listResponse = await request.get('/api/v1/admins', {
        headers: authHeaders(existingAdmin.token),
      });
      listBody = await responseBody(listResponse);

      await attachHttpEvidence('duplicate signup response and follow-up list', {
        duplicateStatus: duplicateResponse.status(),
        duplicateBody,
        listStatus: listResponse.status(),
        matchingAdmins: listBody.admins.filter((admin) => admin.email === existingAdmin.payload.email),
      });

      expect(duplicateResponse.status()).toBe(400);
      expect(duplicateBody.message).toContain('Admin already exist');
      expect(listResponse.status()).toBe(200);
      expect(listBody.admins.filter((admin) => admin.email === existingAdmin.payload.email)).toHaveLength(1);
    });
  } finally {
    await test.step('Cleanup created admin account.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});

test('The API rejects admin signup requests that omit required identity or password fields.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'The API rejects admin signup requests that omit required identity or password fields.',
    subModule: 'Signup',
    priority: 'High',
  });

  const adminEmails = [];
  let incompletePayload;
  let signupResponse;
  let signupBody;
  let matchingAdmins;

  try {
    await test.step('Given a signup payload is missing one or more required fields such as name, email, password, or password confirmation.', async () => {
      incompletePayload = adminPayload('signup.missing');
      delete incompletePayload.name;
      adminEmails.push(incompletePayload.email);
    });

    await test.step('When the API client sends POST /api/v1/admins/signup with the incomplete payload.', async () => {
      signupResponse = await signupAdmin(request, incompletePayload);
      signupBody = await responseBody(signupResponse);
    });

    await test.step('Then the API responds with 400 validation feedback and no admin account is created for the submitted email.', async () => {
      matchingAdmins = await findAdminsByEmail(incompletePayload.email);
      await attachHttpEvidence('missing required signup response', {
        status: signupResponse.status(),
        body: signupBody,
        matchingAdminCount: matchingAdmins.length,
      });

      expect(signupResponse.status()).toBe(400);
      expect(signupBody.message).toContain('Invalid input data');
      expect(matchingAdmins).toHaveLength(0);
    });
  } finally {
    await test.step('Cleanup any admin account created by the negative signup request.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});

test('The API rejects admin signup requests with malformed email addresses, short names, short passwords, or non-matching password confirmation.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'The API rejects admin signup requests with malformed email addresses, short names, short passwords, or non-matching password confirmation.',
    subModule: 'Signup',
    priority: 'High',
  });

  const adminEmails = [];
  let invalidPayloads;
  const responses = [];

  try {
    await test.step('Given signup payloads contain invalid values such as an invalid email, a two-character name, a password shorter than six characters, or a mismatched confirmation.', async () => {
      invalidPayloads = [
        adminPayload('signup.invalid.email', { email: 'not-an-email' }),
        adminPayload('signup.invalid.name', { name: 'Al' }),
        adminPayload('signup.invalid.password', { password: 'short', passwordConfirm: 'short' }),
        adminPayload('signup.invalid.confirmation', { passwordConfirm: 'Different123' }),
      ];
      invalidPayloads.forEach((payload) => {
        if (payload.email.includes('@')) {
          adminEmails.push(payload.email);
        }
      });
    });

    await test.step('When the API client sends POST /api/v1/admins/signup with each malformed payload.', async () => {
      for (const payload of invalidPayloads) {
        const response = await signupAdmin(request, payload);
        responses.push({
          payload,
          response,
          body: await responseBody(response),
        });
      }
    });

    await test.step('Then the API responds with 400 validation feedback for each payload and creates no admin account from those invalid details.', async () => {
      const persistedCounts = [];
      for (const { payload } of responses) {
        if (payload.email.includes('@')) {
          persistedCounts.push((await findAdminsByEmail(payload.email)).length);
        }
      }

      await attachHttpEvidence('malformed signup responses', {
        responses: responses.map(({ payload, response, body }) => ({
          email: payload.email,
          status: response.status(),
          body,
        })),
        persistedCounts,
      });

      responses.forEach(({ response, body }) => {
        expect(response.status()).toBe(400);
        expect(body.message).toContain('Invalid input data');
      });
      expect(persistedCounts.every((count) => count === 0)).toBe(true);
    });
  } finally {
    await test.step('Cleanup any admin accounts created by malformed signup requests.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});

test('The admin signup API does not allow a client to create an admin account with a non-admin role.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'The admin signup API does not allow a client to create an admin account with a non-admin role.',
    subModule: 'Signup',
    priority: 'High',
  });

  const adminEmails = [];
  let payload;
  let signupResponse;
  let signupBody;
  let matchingAdmins;

  try {
    await test.step('Given a signup payload contains otherwise valid admin details but sets role to teacher or student.', async () => {
      payload = adminPayload('signup.role', { role: 'teacher' });
      adminEmails.push(payload.email);
    });

    await test.step('When the API client sends POST /api/v1/admins/signup with the non-admin role value.', async () => {
      signupResponse = await signupAdmin(request, payload);
      signupBody = await responseBody(signupResponse);
    });

    await test.step('Then the API responds with 400 validation feedback and no authenticated account is created from that payload.', async () => {
      matchingAdmins = await findAdminsByEmail(payload.email);
      await attachHttpEvidence('non-admin role signup response', {
        status: signupResponse.status(),
        body: signupBody,
        matchingAdminCount: matchingAdmins.length,
      });

      expect(signupResponse.status()).toBe(400);
      expect(signupBody.message).toContain('Invalid input data');
      expect(matchingAdmins).toHaveLength(0);
    });
  } finally {
    await test.step('Cleanup any admin account created by the non-admin role signup request.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});
