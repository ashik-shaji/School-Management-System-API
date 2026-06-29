const { expect, test } = require('../support/apiTest');
const {
  adminPayload,
  authHeaders,
  cleanupUsersByEmail,
  describeBehavior,
  expectAdminResponseHasNoPassword,
  parseJson,
  signupAdmin,
  signupTeacher,
  teacherPayload,
  uniqueEmail,
} = require('../support/adminAuthSupport');

test('The API denies admin list access when the request does not include an authentication token.', async ({ api }) => {
  await describeBehavior('Protected Access', 'The API denies admin list access when the request does not include an authentication token.');
  const payload = adminPayload({ email: uniqueEmail('access-unauthenticated'), name: 'Access Unauthenticated Admin' });

  await test.step('Given at least one admin account exists', async () => {
    const { response } = await signupAdmin(api, payload);
    expect(response.status()).toBe(201);
  });

  let response;
  let body;
  await test.step('When an API client requests the admin list without an Authorization bearer token', async () => {
    response = await api.get('/api/v1/admins');
    body = await parseJson(response);
  });

  await test.step('Then the API returns unauthorized and does not include the admin list', async () => {
    expect(response.status()).toBe(401);
    expect(body.admins).toBeUndefined();
  });

  await test.step('Cleanup the created admin account', async () => {
    await cleanupUsersByEmail([payload.email]);
  });
});

test('The API denies admin list access when the request includes an invalid authentication token.', async ({ api }) => {
  await describeBehavior('Protected Access', 'The API denies admin list access when the request includes an invalid authentication token.');
  const payload = adminPayload({ email: uniqueEmail('access-invalid-token'), name: 'Access Invalid Token Admin' });

  await test.step('Given at least one admin account exists', async () => {
    const { response } = await signupAdmin(api, payload);
    expect(response.status()).toBe(201);
  });

  let response;
  let body;
  await test.step('When an API client requests the admin list with a malformed or invalid bearer token', async () => {
    response = await api.get('/api/v1/admins', {
      headers: authHeaders('not-a-valid-jwt'),
    });
    body = await parseJson(response);
  });

  await test.step('Then the API returns unauthorized and does not include the admin list', async () => {
    expect(response.status()).toBe(401);
    expect(body.admins).toBeUndefined();
  });

  await test.step('Cleanup the created admin account', async () => {
    await cleanupUsersByEmail([payload.email]);
  });
});

test('A signed-in teacher is denied access to admin-only admin endpoints.', async ({ api }) => {
  await describeBehavior('Protected Access', 'A signed-in teacher is denied access to admin-only admin endpoints.');
  const admin = adminPayload({ email: uniqueEmail('access-teacher-admin'), name: 'Teacher Guard Admin' });
  const teacher = teacherPayload({ email: uniqueEmail('access-teacher'), name: 'Teacher Guard Teacher' });
  let adminToken;
  let teacherToken;

  await test.step('Given an admin account and a teacher account exist, and the teacher has a valid teacher token', async () => {
    const adminSignup = await signupAdmin(api, admin);
    expect(adminSignup.response.status()).toBe(201);
    adminToken = adminSignup.body.token;

    const teacherSignup = await signupTeacher(api, adminToken, teacher);
    expect(teacherSignup.response.status()).toBe(201);
    teacherToken = teacherSignup.body.token;
  });

  let response;
  let body;
  await test.step('When the teacher token is used to request the admin list', async () => {
    response = await api.get('/api/v1/admins', {
      headers: authHeaders(teacherToken),
    });
    body = await parseJson(response);
  });

  await test.step('Then the API returns forbidden and does not include the admin list', async () => {
    expect(response.status()).toBe(403);
    expect(body.admins).toBeUndefined();
  });

  await test.step('Cleanup the created admin and teacher accounts', async () => {
    await cleanupUsersByEmail([admin.email, teacher.email]);
  });
});

test('An authenticated admin can retrieve the admin list and see admin entries without passwords.', async ({ api }) => {
  await describeBehavior('Protected Access', 'An authenticated admin can retrieve the admin list and see admin entries without passwords.');
  const firstAdmin = adminPayload({ email: uniqueEmail('access-list-first'), name: 'List First Admin' });
  const secondAdmin = adminPayload({ email: uniqueEmail('access-list-second'), name: 'List Second Admin' });
  let token;

  await test.step('Given two admin accounts exist and one admin has a valid admin token', async () => {
    const firstSignup = await signupAdmin(api, firstAdmin);
    expect(firstSignup.response.status()).toBe(201);
    token = firstSignup.body.token;
    const secondSignup = await signupAdmin(api, secondAdmin);
    expect(secondSignup.response.status()).toBe(201);
  });

  let response;
  let body;
  await test.step('When the authenticated admin requests the admin list', async () => {
    response = await api.get('/api/v1/admins', {
      headers: authHeaders(token),
    });
    body = await parseJson(response);
  });

  await test.step('Then the API returns success with the known admin entries and no password fields in the listed admin records', async () => {
    expect(response.status()).toBe(200);
    const emails = body.admins.map((admin) => admin.email);
    expect(emails).toContain(firstAdmin.email);
    expect(emails).toContain(secondAdmin.email);
    expect(expectAdminResponseHasNoPassword(body)).toBeTruthy();
  });

  await test.step('Cleanup the created admin accounts', async () => {
    await cleanupUsersByEmail([firstAdmin.email, secondAdmin.email]);
  });
});
