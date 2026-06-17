const { expect, test } = require('@playwright/test');

const {
  annotateBehavior,
  attachHttpEvidence,
  authHeaders,
  cleanupAdminsByEmail,
  createAuthenticatedAdmin,
  loginAdmin,
  responseBody,
} = require('./support/admin-api');

test('An authenticated admin can update their own name and email and see the changed values on the returned profile.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'An authenticated admin can update their own name and email and see the changed values on the returned profile.',
    subModule: 'Profile Update',
    priority: 'High',
  });

  const adminEmails = [];
  let admin;
  let updatePayload;
  let updateResponse;
  let updateBody;

  try {
    await test.step('Given an admin account exists and the API client has a valid bearer token for that admin.', async () => {
      admin = await createAuthenticatedAdmin(request, 'profile.update.valid');
      adminEmails.push(admin.payload.email);
      expect(admin.response.status()).toBe(201);
      updatePayload = {
        name: 'Updated Admin E2E User',
        email: `updated.${admin.payload.email}`,
      };
      adminEmails.push(updatePayload.email);
    });

    await test.step('When the API client sends PATCH /api/v1/admins/updateAdmin with a valid new name and email.', async () => {
      updateResponse = await request.patch('/api/v1/admins/updateAdmin', {
        headers: authHeaders(admin.token),
        data: updatePayload,
      });
      updateBody = await responseBody(updateResponse);
    });

    await test.step('Then the API responds with 200, status success, and the updated admin data containing the new name and email.', async () => {
      await attachHttpEvidence('profile update response', {
        status: updateResponse.status(),
        body: updateBody,
      });

      expect(updateResponse.status()).toBe(200);
      expect(updateBody.status).toBe('success');
      expect(updateBody.updatedadmin).toEqual(
        expect.objectContaining({
          name: updatePayload.name,
          email: updatePayload.email,
        })
      );
    });
  } finally {
    await test.step('Cleanup created admin account.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});

test('The API rejects admin profile updates with an invalid email address or an invalid name length.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'The API rejects admin profile updates with an invalid email address or an invalid name length.',
    subModule: 'Profile Update',
    priority: 'High',
  });

  const adminEmails = [];
  const invalidUpdates = [];
  let admin;
  let profileResponse;
  let profileBody;

  try {
    await test.step('Given an admin account exists and the API client has a valid bearer token for that admin.', async () => {
      admin = await createAuthenticatedAdmin(request, 'profile.update.invalid');
      adminEmails.push(admin.payload.email);
      expect(admin.response.status()).toBe(201);
      invalidUpdates.push({ label: 'invalid email', payload: { email: 'not-an-email' } });
      invalidUpdates.push({ label: 'short name', payload: { name: 'Al' } });
    });

    await test.step('When the API client sends PATCH /api/v1/admins/updateAdmin with an invalid email or a name shorter than three characters.', async () => {
      for (const item of invalidUpdates) {
        const response = await request.patch('/api/v1/admins/updateAdmin', {
          headers: authHeaders(admin.token),
          data: item.payload,
        });
        item.response = response;
        item.body = await responseBody(response);
      }
    });

    await test.step('Then the API responds with 400 validation feedback and the admin profile retains its previous values.', async () => {
      profileResponse = await request.get(`/api/v1/admins/${admin.adminId}`, {
        headers: authHeaders(admin.token),
      });
      profileBody = await responseBody(profileResponse);

      await attachHttpEvidence('invalid profile update responses', {
        responses: invalidUpdates.map((item) => ({
          label: item.label,
          status: item.response.status(),
          body: item.body,
        })),
        profileStatus: profileResponse.status(),
        profileBody,
      });

      invalidUpdates.forEach((item) => {
        expect(item.response.status()).toBe(400);
        expect(item.body.message).toContain('Invalid input data');
      });
      expect(profileResponse.status()).toBe(200);
      expect(profileBody.admin.email).toBe(admin.payload.email);
      expect(profileBody.admin.name).toBe(admin.payload.name);
    });
  } finally {
    await test.step('Cleanup created admin account.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});

test('The profile update API refuses password changes and directs clients to the dedicated password update API.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'The profile update API refuses password changes and directs clients to the dedicated password update API.',
    subModule: 'Profile Update',
    priority: 'High',
  });

  const adminEmails = [];
  let admin;
  let updateResponse;
  let updateBody;
  let loginResponse;
  let loginBody;

  try {
    await test.step('Given an admin account exists and the API client has a valid bearer token for that admin.', async () => {
      admin = await createAuthenticatedAdmin(request, 'profile.update.password');
      adminEmails.push(admin.payload.email);
      expect(admin.response.status()).toBe(201);
    });

    await test.step('When the API client sends PATCH /api/v1/admins/updateAdmin with password or password confirmation fields.', async () => {
      updateResponse = await request.patch('/api/v1/admins/updateAdmin', {
        headers: authHeaders(admin.token),
        data: {
          password: 'NewPass123',
          passwordConfirm: 'NewPass123',
        },
      });
      updateBody = await responseBody(updateResponse);
    });

    await test.step('Then the API responds with 400 and the admin can still log in with the original password.', async () => {
      loginResponse = await loginAdmin(request, admin.payload.email, admin.payload.password);
      loginBody = await responseBody(loginResponse);

      await attachHttpEvidence('profile password-field rejection response', {
        updateStatus: updateResponse.status(),
        updateBody,
        loginStatus: loginResponse.status(),
        loginBody,
      });

      expect(updateResponse.status()).toBe(400);
      expect(updateBody.message).toContain('This route is not for password updates');
      expect(loginResponse.status()).toBe(200);
      expect(loginBody.token).toEqual(expect.any(String));
    });
  } finally {
    await test.step('Cleanup created admin account.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});

test('The profile update API does not allow an admin to change protected fields such as role or managed entity relationships through the profile update endpoint.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'The profile update API does not allow an admin to change protected fields such as role or managed entity relationships through the profile update endpoint.',
    subModule: 'Profile Update',
    priority: 'Medium',
  });

  const adminEmails = [];
  let admin;
  let updateResponse;
  let updateBody;
  let profileResponse;
  let profileBody;

  try {
    await test.step('Given an admin account exists and the API client has a valid bearer token for that admin.', async () => {
      admin = await createAuthenticatedAdmin(request, 'profile.update.protected');
      adminEmails.push(admin.payload.email);
      expect(admin.response.status()).toBe(201);
    });

    await test.step('When the API client sends PATCH /api/v1/admins/updateAdmin with protected fields such as role, teachers, students, academic years, programs, or class levels.', async () => {
      updateResponse = await request.patch('/api/v1/admins/updateAdmin', {
        headers: authHeaders(admin.token),
        data: {
          role: 'teacher',
          teachers: ['64f000000000000000000001'],
          students: ['64f000000000000000000002'],
          academicYears: ['64f000000000000000000003'],
          programs: ['64f000000000000000000004'],
          classLevels: ['64f000000000000000000005'],
        },
      });
      updateBody = await responseBody(updateResponse);
    });

    await test.step('Then the API response and a follow-up profile read show that only allowed profile fields were changed and protected fields stayed unchanged.', async () => {
      profileResponse = await request.get(`/api/v1/admins/${admin.adminId}`, {
        headers: authHeaders(admin.token),
      });
      profileBody = await responseBody(profileResponse);

      await attachHttpEvidence('protected profile fields response', {
        updateStatus: updateResponse.status(),
        updateBody,
        profileStatus: profileResponse.status(),
        profileBody,
      });

      expect(updateResponse.status()).toBe(200);
      expect(profileResponse.status()).toBe(200);
      expect(profileBody.admin.role).toBe('admin');
      expect(profileBody.admin.email).toBe(admin.payload.email);
      expect(profileBody.admin.teachers).toEqual([]);
      expect(profileBody.admin.students).toEqual([]);
      expect(profileBody.admin.academicYears).toEqual([]);
      expect(profileBody.admin.programs).toEqual([]);
      expect(profileBody.admin.classLevels).toEqual([]);
    });
  } finally {
    await test.step('Cleanup created admin account.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});

test('The API prevents an admin from changing their email address to one already used by another admin.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'The API prevents an admin from changing their email address to one already used by another admin.',
    subModule: 'Profile Update',
    priority: 'Medium',
  });

  const adminEmails = [];
  let firstAdmin;
  let secondAdmin;
  let updateResponse;
  let updateBody;
  let firstProfileResponse;
  let firstProfileBody;
  let secondProfileResponse;
  let secondProfileBody;

  try {
    await test.step('Given two admin accounts exist and the API client is authenticated as the first admin.', async () => {
      firstAdmin = await createAuthenticatedAdmin(request, 'profile.update.duplicate.first');
      secondAdmin = await createAuthenticatedAdmin(request, 'profile.update.duplicate.second');
      adminEmails.push(firstAdmin.payload.email, secondAdmin.payload.email);
      expect(firstAdmin.response.status()).toBe(201);
      expect(secondAdmin.response.status()).toBe(201);
    });

    await test.step("When the API client sends PATCH /api/v1/admins/updateAdmin using the second admin's email address.", async () => {
      updateResponse = await request.patch('/api/v1/admins/updateAdmin', {
        headers: authHeaders(firstAdmin.token),
        data: {
          email: secondAdmin.payload.email,
        },
      });
      updateBody = await responseBody(updateResponse);
    });

    await test.step('Then the API responds with a client error and both admin accounts keep their original email addresses.', async () => {
      firstProfileResponse = await request.get(`/api/v1/admins/${firstAdmin.adminId}`, {
        headers: authHeaders(firstAdmin.token),
      });
      firstProfileBody = await responseBody(firstProfileResponse);
      secondProfileResponse = await request.get(`/api/v1/admins/${secondAdmin.adminId}`, {
        headers: authHeaders(secondAdmin.token),
      });
      secondProfileBody = await responseBody(secondProfileResponse);

      await attachHttpEvidence('duplicate email profile update response', {
        updateStatus: updateResponse.status(),
        updateBody,
        firstProfileStatus: firstProfileResponse.status(),
        firstProfileBody,
        secondProfileStatus: secondProfileResponse.status(),
        secondProfileBody,
      });

      expect(updateResponse.status()).toBeGreaterThanOrEqual(400);
      expect(updateResponse.status()).toBeLessThan(500);
      expect(firstProfileResponse.status()).toBe(200);
      expect(secondProfileResponse.status()).toBe(200);
      expect(firstProfileBody.admin.email).toBe(firstAdmin.payload.email);
      expect(secondProfileBody.admin.email).toBe(secondAdmin.payload.email);
    });
  } finally {
    await test.step('Cleanup created admin accounts.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});
