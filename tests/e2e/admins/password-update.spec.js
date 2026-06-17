const { expect, test } = require('@playwright/test');

const {
  annotateBehavior,
  attachHttpEvidence,
  authHeaders,
  cleanupAdminsByEmail,
  createAuthenticatedAdmin,
  delay,
  loginAdmin,
  responseBody,
} = require('./support/admin-api');

const passwordUpdatePayload = ({ oldPassword, newPassword, passwordConfirm }) => ({
  oldPassword,
  newPassword,
  password: newPassword,
  passwordConfirm,
});

test('An authenticated admin can change their password by providing the current password, a new password, and matching confirmation.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'An authenticated admin can change their password by providing the current password, a new password, and matching confirmation.',
    subModule: 'Password Update',
    priority: 'Critical',
  });

  const adminEmails = [];
  let admin;
  let updateResponse;
  let updateBody;
  let oldPasswordLoginResponse;
  let oldPasswordLoginBody;
  let newPasswordLoginResponse;
  let newPasswordLoginBody;
  const newPassword = 'NewAdminPass123';

  try {
    await test.step('Given an admin account exists and the API client has a valid bearer token for that admin.', async () => {
      admin = await createAuthenticatedAdmin(request, 'password.update.valid');
      adminEmails.push(admin.payload.email);
      expect(admin.response.status()).toBe(201);
    });

    await test.step('When the API client sends PATCH /api/v1/admins/updateMyPassword with oldPassword, newPassword, and matching passwordConfirm.', async () => {
      updateResponse = await request.patch('/api/v1/admins/updateMyPassword', {
        headers: authHeaders(admin.token),
        data: passwordUpdatePayload({
          oldPassword: admin.payload.password,
          newPassword,
          passwordConfirm: newPassword,
        }),
      });
      updateBody = await responseBody(updateResponse);
    });

    await test.step('Then the API responds with 200, issues a new token, rejects login with the old password, and accepts login with the new password.', async () => {
      oldPasswordLoginResponse = await loginAdmin(request, admin.payload.email, admin.payload.password);
      oldPasswordLoginBody = await responseBody(oldPasswordLoginResponse);
      newPasswordLoginResponse = await loginAdmin(request, admin.payload.email, newPassword);
      newPasswordLoginBody = await responseBody(newPasswordLoginResponse);

      await attachHttpEvidence('password update response and login checks', {
        updateStatus: updateResponse.status(),
        updateBody,
        oldPasswordLoginStatus: oldPasswordLoginResponse.status(),
        oldPasswordLoginBody,
        newPasswordLoginStatus: newPasswordLoginResponse.status(),
        newPasswordLoginBody,
      });

      expect(updateResponse.status()).toBe(200);
      expect(updateBody.status).toBe('success');
      expect(updateBody.token).toEqual(expect.any(String));
      expect(updateBody.user.password).toBeUndefined();
      expect(oldPasswordLoginResponse.status()).toBe(401);
      expect(oldPasswordLoginBody.token).toBeUndefined();
      expect(newPasswordLoginResponse.status()).toBe(200);
      expect(newPasswordLoginBody.token).toEqual(expect.any(String));
    });
  } finally {
    await test.step('Cleanup created admin account.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});

test('The password update API rejects requests when the current admin password is incorrect.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior: 'The password update API rejects requests when the current admin password is incorrect.',
    subModule: 'Password Update',
    priority: 'Critical',
  });

  const adminEmails = [];
  let admin;
  let updateResponse;
  let updateBody;
  let loginResponse;
  let loginBody;
  const newPassword = 'RejectedPass123';

  try {
    await test.step('Given an admin account exists and the API client has a valid bearer token for that admin.', async () => {
      admin = await createAuthenticatedAdmin(request, 'password.update.incorrect');
      adminEmails.push(admin.payload.email);
      expect(admin.response.status()).toBe(201);
    });

    await test.step('When the API client sends PATCH /api/v1/admins/updateMyPassword with an incorrect oldPassword and a valid new password confirmation.', async () => {
      updateResponse = await request.patch('/api/v1/admins/updateMyPassword', {
        headers: authHeaders(admin.token),
        data: passwordUpdatePayload({
          oldPassword: 'WrongCurrentPass123',
          newPassword,
          passwordConfirm: newPassword,
        }),
      });
      updateBody = await responseBody(updateResponse);
    });

    await test.step('Then the API responds with 401 and the admin can still log in with the original password.', async () => {
      loginResponse = await loginAdmin(request, admin.payload.email, admin.payload.password);
      loginBody = await responseBody(loginResponse);

      await attachHttpEvidence('incorrect current password response', {
        updateStatus: updateResponse.status(),
        updateBody,
        loginStatus: loginResponse.status(),
        loginBody,
      });

      expect(updateResponse.status()).toBe(401);
      expect(updateBody.message).toContain('Your current password is incorrect');
      expect(loginResponse.status()).toBe(200);
      expect(loginBody.token).toEqual(expect.any(String));
    });
  } finally {
    await test.step('Cleanup created admin account.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});

test('The password update API rejects requests when the new password is missing, too short, or does not match the confirmation.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'The password update API rejects requests when the new password is missing, too short, or does not match the confirmation.',
    subModule: 'Password Update',
    priority: 'High',
  });

  const adminEmails = [];
  const invalidUpdates = [];
  let admin;
  let loginResponse;
  let loginBody;

  try {
    await test.step('Given an admin account exists and the API client has a valid bearer token for that admin.', async () => {
      admin = await createAuthenticatedAdmin(request, 'password.update.invalid');
      adminEmails.push(admin.payload.email);
      expect(admin.response.status()).toBe(201);
      invalidUpdates.push({
        label: 'missing new password',
        payload: {
          oldPassword: admin.payload.password,
          passwordConfirm: 'NewAdminPass123',
        },
      });
      invalidUpdates.push({
        label: 'short new password',
        payload: passwordUpdatePayload({
          oldPassword: admin.payload.password,
          newPassword: 'short',
          passwordConfirm: 'short',
        }),
      });
      invalidUpdates.push({
        label: 'mismatched confirmation',
        payload: passwordUpdatePayload({
          oldPassword: admin.payload.password,
          newPassword: 'NewAdminPass123',
          passwordConfirm: 'DifferentPass123',
        }),
      });
    });

    await test.step('When the API client sends PATCH /api/v1/admins/updateMyPassword with invalid new password details.', async () => {
      for (const item of invalidUpdates) {
        const response = await request.patch('/api/v1/admins/updateMyPassword', {
          headers: authHeaders(admin.token),
          data: item.payload,
        });
        item.response = response;
        item.body = await responseBody(response);
      }
    });

    await test.step('Then the API responds with 400 validation feedback and the admin can still log in with the original password.', async () => {
      loginResponse = await loginAdmin(request, admin.payload.email, admin.payload.password);
      loginBody = await responseBody(loginResponse);

      await attachHttpEvidence('invalid password update responses', {
        responses: invalidUpdates.map((item) => ({
          label: item.label,
          status: item.response.status(),
          body: item.body,
        })),
        loginStatus: loginResponse.status(),
        loginBody,
      });

      invalidUpdates.forEach((item) => {
        expect(item.response.status()).toBe(400);
        expect(item.body.message).toContain('Invalid input data');
      });
      expect(loginResponse.status()).toBe(200);
      expect(loginBody.token).toEqual(expect.any(String));
    });
  } finally {
    await test.step('Cleanup created admin account.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});

test('An admin token issued before a password change can no longer access protected admin APIs after the password is changed.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'An admin token issued before a password change can no longer access protected admin APIs after the password is changed.',
    subModule: 'Password Update',
    priority: 'High',
  });

  const adminEmails = [];
  let admin;
  let updateResponse;
  let updateBody;
  let oldTokenResponse;
  let oldTokenBody;
  const newPassword = 'TokenInvalidated123';

  try {
    await test.step('Given an admin is logged in and has an existing bearer token.', async () => {
      admin = await createAuthenticatedAdmin(request, 'password.update.token');
      adminEmails.push(admin.payload.email);
      expect(admin.response.status()).toBe(201);
      await delay(1500);
    });

    await test.step('When the admin changes their password and then sends GET /api/v1/admins with the old bearer token.', async () => {
      updateResponse = await request.patch('/api/v1/admins/updateMyPassword', {
        headers: authHeaders(admin.token),
        data: passwordUpdatePayload({
          oldPassword: admin.payload.password,
          newPassword,
          passwordConfirm: newPassword,
        }),
      });
      updateBody = await responseBody(updateResponse);

      oldTokenResponse = await request.get('/api/v1/admins', {
        headers: authHeaders(admin.token),
      });
      oldTokenBody = await responseBody(oldTokenResponse);
    });

    await test.step('Then the API responds with 401 and requires the admin to log in again with the new password.', async () => {
      await attachHttpEvidence('old token after password change response', {
        updateStatus: updateResponse.status(),
        updateBody,
        oldTokenStatus: oldTokenResponse.status(),
        oldTokenBody,
      });

      expect(updateResponse.status()).toBe(200);
      expect(updateBody.token).toEqual(expect.any(String));
      expect(oldTokenResponse.status()).toBe(401);
      expect(oldTokenBody.message).toContain('User recently changed the password');
    });
  } finally {
    await test.step('Cleanup created admin account.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});
