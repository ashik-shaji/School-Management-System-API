const { expect, test } = require('../support/apiTest');
const {
  adminPayload,
  authHeaders,
  cleanupUsersByEmail,
  describeBehavior,
  expectAdminResponseHasNoPassword,
  loginAdmin,
  parseJson,
  signupAdmin,
  uniqueEmail,
} = require('../support/adminAuthSupport');

test('An authenticated admin can retrieve the requested admin profile by id.', async ({ api }) => {
  test.fail(true, 'Known app issue: GET /api/v1/admins/:id appears to return the authenticated admin instead of the requested id.');
  await describeBehavior('Profile Lookup', 'An authenticated admin can retrieve the requested admin profile by id.');
  const firstAdmin = adminPayload({ email: uniqueEmail('profile-lookup-first'), name: 'Profile First Admin' });
  const secondAdmin = adminPayload({ email: uniqueEmail('profile-lookup-second'), name: 'Profile Second Admin' });
  let token;
  let requestedAdminId;

  await test.step('Given two admin accounts exist and one admin has a valid admin token', async () => {
    const firstSignup = await signupAdmin(api, firstAdmin);
    expect(firstSignup.response.status()).toBe(201);
    token = firstSignup.body.token;
    const secondSignup = await signupAdmin(api, secondAdmin);
    expect(secondSignup.response.status()).toBe(201);
    requestedAdminId = secondSignup.body.user._id;
  });

  let response;
  let body;
  await test.step("When the authenticated admin requests the other admin's profile by that admin id", async () => {
    response = await api.get(`/api/v1/admins/${requestedAdminId}`, {
      headers: authHeaders(token),
    });
    body = await parseJson(response);
  });

  await test.step("Then the API returns success with the requested admin's public profile and no password field", async () => {
    expect(response.status()).toBe(200);
    expect(body.admin._id).toBe(requestedAdminId);
    expect(body.admin.email).toBe(secondAdmin.email);
    expect(expectAdminResponseHasNoPassword(body)).toBeTruthy();
  });

  await test.step('Cleanup the created admin accounts', async () => {
    await cleanupUsersByEmail([firstAdmin.email, secondAdmin.email]);
  });
});

test('An authenticated admin can update their own public profile name and email.', async ({ api }) => {
  await describeBehavior('Profile Update', 'An authenticated admin can update their own public profile name and email.');
  const password = 'Password123!';
  const payload = adminPayload({ email: uniqueEmail('profile-update-original'), name: 'Original Profile Admin', password });
  const newEmail = uniqueEmail('profile-update-new');
  let token;

  await test.step('Given an admin account exists with a valid admin token and a unique replacement email address', async () => {
    const signup = await signupAdmin(api, payload);
    expect(signup.response.status()).toBe(201);
    token = signup.body.token;
    await cleanupUsersByEmail([newEmail]);
  });

  let response;
  let body;
  await test.step('When the admin submits a profile update with a new name and email', async () => {
    response = await api.patch('/api/v1/admins/updateAdmin', {
      data: { name: 'Updated Profile Admin', email: newEmail },
      headers: authHeaders(token),
    });
    body = await parseJson(response);
  });

  await test.step('Then the API returns success with the updated name and email and does not expose the password', async () => {
    expect(response.status()).toBe(200);
    expect(body.updatedadmin.name).toBe('Updated Profile Admin');
    expect(body.updatedadmin.email).toBe(newEmail);
    expect(expectAdminResponseHasNoPassword(body)).toBeTruthy();

    const login = await loginAdmin(api, newEmail, password);
    expect(login.response.status()).toBe(200);
  });

  await test.step('Cleanup the updated admin account', async () => {
    await cleanupUsersByEmail([payload.email, newEmail]);
  });
});

test('The API rejects an authenticated admin profile update when the replacement email is not a valid email format.', async ({ api }) => {
  await describeBehavior('Profile Update', 'The API rejects an authenticated admin profile update when the replacement email is not a valid email format.');
  const password = 'Password123!';
  const payload = adminPayload({ email: uniqueEmail('profile-invalid-email'), name: 'Invalid Email Profile Admin', password });
  let token;

  await test.step('Given an admin account exists with a valid admin token', async () => {
    const signup = await signupAdmin(api, payload);
    expect(signup.response.status()).toBe(201);
    token = signup.body.token;
  });

  let response;
  let body;
  await test.step('When the admin submits a profile update with an invalid email format', async () => {
    response = await api.patch('/api/v1/admins/updateAdmin', {
      data: { email: 'not-an-email' },
      headers: authHeaders(token),
    });
    body = await parseJson(response);
  });

  await test.step("Then the API returns a validation error and the admin's existing email remains usable", async () => {
    expect(response.status()).toBe(400);
    expect(body.token).toBeUndefined();
    const login = await loginAdmin(api, payload.email, password);
    expect(login.response.status()).toBe(200);
  });

  await test.step('Cleanup the created admin account', async () => {
    await cleanupUsersByEmail([payload.email]);
  });
});

test('The profile update API does not allow an admin to change their role through profile fields.', async ({ api }) => {
  await describeBehavior('Profile Update', 'The profile update API does not allow an admin to change their role through profile fields.');
  const payload = adminPayload({ email: uniqueEmail('profile-role'), name: 'Role Profile Admin' });
  let token;

  await test.step('Given an admin account exists with a valid admin token', async () => {
    const signup = await signupAdmin(api, payload);
    expect(signup.response.status()).toBe(201);
    token = signup.body.token;
  });

  let response;
  let body;
  await test.step('When the admin submits a profile update that includes a different role value', async () => {
    response = await api.patch('/api/v1/admins/updateAdmin', {
      data: { name: 'Still Admin', role: 'teacher' },
      headers: authHeaders(token),
    });
    body = await parseJson(response);
  });

  await test.step('Then the API prevents the role change and the admin remains an admin in subsequent profile or list responses', async () => {
    expect(response.status()).toBe(200);
    expect(body.updatedadmin.role).toBe('admin');

    const listResponse = await api.get('/api/v1/admins', {
      headers: authHeaders(token),
    });
    const listBody = await parseJson(listResponse);
    const updatedAdmin = listBody.admins.find((admin) => admin.email === payload.email);
    expect(updatedAdmin.role).toBe('admin');
  });

  await test.step('Cleanup the created admin account', async () => {
    await cleanupUsersByEmail([payload.email]);
  });
});

test('The profile update API rejects attempts to change an admin password through the profile update endpoint.', async ({ api }) => {
  await describeBehavior('Profile Update', 'The profile update API rejects attempts to change an admin password through the profile update endpoint.');
  const originalPassword = 'Password123!';
  const attemptedPassword = 'NewPassword123!';
  const payload = adminPayload({
    email: uniqueEmail('profile-password'),
    name: 'Profile Password Admin',
    password: originalPassword,
  });
  let token;

  await test.step('Given an admin account exists with a valid admin token', async () => {
    const signup = await signupAdmin(api, payload);
    expect(signup.response.status()).toBe(201);
    token = signup.body.token;
  });

  let response;
  let body;
  await test.step('When the admin submits password fields to the profile update endpoint', async () => {
    response = await api.patch('/api/v1/admins/updateAdmin', {
      data: { password: attemptedPassword, passwordConfirm: attemptedPassword },
      headers: authHeaders(token),
    });
    body = await parseJson(response);
  });

  await test.step('Then the API returns a client error and the admin can still log in only with the original password', async () => {
    expect(response.status()).toBe(400);
    expect(body.token).toBeUndefined();

    const originalLogin = await loginAdmin(api, payload.email, originalPassword);
    expect(originalLogin.response.status()).toBe(200);
    const attemptedLogin = await loginAdmin(api, payload.email, attemptedPassword);
    expect(attemptedLogin.response.status()).toBe(401);
  });

  await test.step('Cleanup the created admin account', async () => {
    await cleanupUsersByEmail([payload.email]);
  });
});
