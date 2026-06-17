const { expect, test } = require('@playwright/test');

const {
  annotateBehavior,
  attachHttpEvidence,
  authHeaders,
  cleanupAdminsByEmail,
  cleanupTeachersByEmail,
  createAuthenticatedAdmin,
  createTeacherViaAdmin,
  loginAdmin,
  responseBody,
} = require('./support/admin-api');

test('Protected admin APIs reject requests that do not include an authentication token.', async ({ request }) => {
  await annotateBehavior({
    behavior: 'Protected admin APIs reject requests that do not include an authentication token.',
    subModule: 'Authorization',
    priority: 'Critical',
  });

  let response;
  let body;

  await test.step('Given no Authorization header is provided.', async () => {});

  await test.step('When the API client sends GET /api/v1/admins.', async () => {
    response = await request.get('/api/v1/admins');
    body = await responseBody(response);
  });

  await test.step('Then the API responds with 401 and does not return the admin list.', async () => {
    await attachHttpEvidence('unauthenticated admin list response', {
      status: response.status(),
      body,
    });

    expect(response.status()).toBe(401);
    expect(body.admins).toBeUndefined();
  });
});

test('Protected admin APIs reject requests that include an invalid bearer token.', async ({ request }) => {
  await annotateBehavior({
    behavior: 'Protected admin APIs reject requests that include an invalid bearer token.',
    subModule: 'Authorization',
    priority: 'Critical',
  });

  let response;
  let body;

  await test.step('Given the API client has a malformed or tampered bearer token.', async () => {});

  await test.step('When the API client sends GET /api/v1/admins with the invalid Authorization header.', async () => {
    response = await request.get('/api/v1/admins', {
      headers: authHeaders('not-a-valid-token'),
    });
    body = await responseBody(response);
  });

  await test.step('Then the API responds with 401 and does not return protected admin data.', async () => {
    await attachHttpEvidence('invalid bearer token response', {
      status: response.status(),
      body,
    });

    expect(response.status()).toBe(401);
    expect(body.admins).toBeUndefined();
  });
});

test('Protected admin APIs deny access to authenticated users whose role is not admin.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior: 'Protected admin APIs deny access to authenticated users whose role is not admin.',
    subModule: 'Authorization',
    priority: 'Critical',
  });

  const adminEmails = [];
  const teacherEmails = [];
  let admin;
  let teacher;
  let teacherLoginResponse;
  let teacherLoginBody;
  let protectedResponse;
  let protectedBody;

  try {
    await test.step('Given a teacher or student account exists and the API client has a valid token for that non-admin user.', async () => {
      admin = await createAuthenticatedAdmin(request, 'authorization.admin');
      adminEmails.push(admin.payload.email);
      expect(admin.response.status()).toBe(201);

      teacher = await createTeacherViaAdmin(request, admin.token, 'authorization.teacher');
      teacherEmails.push(teacher.payload.email);
      expect(teacher.response.status()).toBe(201);

      teacherLoginResponse = await request.post('/api/v1/teachers/login', {
        data: {
          email: teacher.payload.email,
          password: teacher.payload.password,
        },
      });
      teacherLoginBody = await responseBody(teacherLoginResponse);
      expect(teacherLoginResponse.status()).toBe(200);
      expect(teacherLoginBody.token).toEqual(expect.any(String));
    });

    await test.step('When the API client sends GET /api/v1/admins with the non-admin bearer token.', async () => {
      protectedResponse = await request.get('/api/v1/admins', {
        headers: authHeaders(teacherLoginBody.token),
      });
      protectedBody = await responseBody(protectedResponse);
    });

    await test.step('Then the API responds with 403 and does not return protected admin data.', async () => {
      await attachHttpEvidence('non-admin protected route response', {
        teacherLoginStatus: teacherLoginResponse.status(),
        protectedStatus: protectedResponse.status(),
        protectedBody,
      });

      expect(protectedResponse.status()).toBe(403);
      expect(protectedBody.message).toContain("You don't have permission");
      expect(protectedBody.admins).toBeUndefined();
    });
  } finally {
    await test.step('Cleanup created teacher and admin accounts.', async () => {
      await cleanupTeachersByEmail(teacherEmails);
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});

test('An authenticated admin can retrieve the list of admin accounts without password fields being exposed.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'An authenticated admin can retrieve the list of admin accounts without password fields being exposed.',
    subModule: 'Admin List',
    priority: 'High',
  });

  const adminEmails = [];
  let firstAdmin;
  let secondAdmin;
  let listResponse;
  let listBody;

  try {
    await test.step('Given at least two admin accounts exist and the API client has a valid admin bearer token.', async () => {
      firstAdmin = await createAuthenticatedAdmin(request, 'read.list.first');
      secondAdmin = await createAuthenticatedAdmin(request, 'read.list.second');
      adminEmails.push(firstAdmin.payload.email, secondAdmin.payload.email);
      expect(firstAdmin.response.status()).toBe(201);
      expect(secondAdmin.response.status()).toBe(201);
    });

    await test.step('When the API client sends GET /api/v1/admins.', async () => {
      listResponse = await request.get('/api/v1/admins', {
        headers: authHeaders(firstAdmin.token),
      });
      listBody = await responseBody(listResponse);
    });

    await test.step('Then the API responds with 200, status success, and an admins array that includes the expected admin emails and excludes password fields.', async () => {
      const matchingAdmins = listBody.admins.filter((admin) => adminEmails.includes(admin.email));
      await attachHttpEvidence('admin list response', {
        status: listResponse.status(),
        matchingAdmins,
      });

      expect(listResponse.status()).toBe(200);
      expect(listBody.status).toBe('success');
      expect(matchingAdmins.map((admin) => admin.email)).toEqual(expect.arrayContaining(adminEmails));
      matchingAdmins.forEach((admin) => {
        expect(admin.password).toBeUndefined();
        expect(admin.passwordConfirm).toBeUndefined();
      });
    });
  } finally {
    await test.step('Cleanup created admin accounts.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});

test('An authenticated admin can retrieve their own profile through the admin profile API without password fields being exposed.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'An authenticated admin can retrieve their own profile through the admin profile API without password fields being exposed.',
    subModule: 'Admin Profile',
    priority: 'High',
  });

  const adminEmails = [];
  let admin;
  let profileResponse;
  let profileBody;

  try {
    await test.step('Given an admin account exists and the API client has a valid bearer token for that admin.', async () => {
      admin = await createAuthenticatedAdmin(request, 'read.profile');
      adminEmails.push(admin.payload.email);
      expect(admin.response.status()).toBe(201);
    });

    await test.step('When the API client sends GET /api/v1/admins/{adminId} using that admin account id.', async () => {
      profileResponse = await request.get(`/api/v1/admins/${admin.adminId}`, {
        headers: authHeaders(admin.token),
      });
      profileBody = await responseBody(profileResponse);
    });

    await test.step('Then the API responds with 200, status success, and the authenticated admin profile without password fields.', async () => {
      await attachHttpEvidence('admin profile response', {
        status: profileResponse.status(),
        body: profileBody,
      });

      expect(profileResponse.status()).toBe(200);
      expect(profileBody.status).toBe('success');
      expect(profileBody.admin).toEqual(
        expect.objectContaining({
          _id: admin.adminId,
          email: admin.payload.email,
          role: 'admin',
        })
      );
      expect(profileBody.admin.password).toBeUndefined();
      expect(profileBody.admin.passwordConfirm).toBeUndefined();
    });
  } finally {
    await test.step('Cleanup created admin account.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});

test('The token returned by admin login authorizes protected admin APIs when it is sent as a Bearer token.', async ({
  request,
}) => {
  await annotateBehavior({
    behavior:
      'The token returned by admin login authorizes protected admin APIs when it is sent as a Bearer token.',
    subModule: 'Authorization',
    priority: 'Critical',
  });

  const adminEmails = [];
  let admin;
  let loginResponse;
  let loginBody;
  let protectedResponse;
  let protectedBody;

  try {
    await test.step('Given an admin logs in successfully and receives a token in the login response.', async () => {
      admin = await createAuthenticatedAdmin(request, 'authorization.bearer');
      adminEmails.push(admin.payload.email);
      expect(admin.response.status()).toBe(201);

      loginResponse = await loginAdmin(request, admin.payload.email, admin.payload.password);
      loginBody = await responseBody(loginResponse);
      expect(loginResponse.status()).toBe(200);
      expect(loginBody.token).toEqual(expect.any(String));
    });

    await test.step('When the API client sends GET /api/v1/admins with Authorization set to Bearer plus that token.', async () => {
      protectedResponse = await request.get('/api/v1/admins', {
        headers: authHeaders(loginBody.token),
      });
      protectedBody = await responseBody(protectedResponse);
    });

    await test.step('Then the API responds with 200 and returns protected admin data.', async () => {
      await attachHttpEvidence('bearer token protected route response', {
        loginStatus: loginResponse.status(),
        protectedStatus: protectedResponse.status(),
        protectedBody,
      });

      expect(protectedResponse.status()).toBe(200);
      expect(protectedBody.status).toBe('success');
      expect(protectedBody.admins.map((item) => item.email)).toContain(admin.payload.email);
    });
  } finally {
    await test.step('Cleanup created admin account.', async () => {
      await cleanupAdminsByEmail(adminEmails);
    });
  }
});
