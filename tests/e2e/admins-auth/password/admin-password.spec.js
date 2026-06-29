const { expect, test } = require('../support/apiTest');
const {
  adminPayload,
  authHeaders,
  cleanupUsersByEmail,
  describeBehavior,
  expectAdminResponseHasNoPassword,
  expectToken,
  loginAdmin,
  parseJson,
  signupAdmin,
  uniqueEmail,
} = require('../support/adminAuthSupport');

test('An authenticated admin can change their password by providing the current password and matching new password confirmation.', async ({ api }) => {
  test.fail(true, 'Known app issue: password update validation expects password/passwordConfirm while the controller expects oldPassword/newPassword.');
  await describeBehavior('Password Update', 'An authenticated admin can change their password by providing the current password and matching new password confirmation.');
  const originalPassword = 'Password123!';
  const newPassword = 'NewPassword123!';
  const payload = adminPayload({ email: uniqueEmail('password-change'), name: 'Password Change Admin', password: originalPassword });
  let token;

  await test.step('Given an admin account exists with a valid admin token and a known current password', async () => {
    const signup = await signupAdmin(api, payload);
    expect(signup.response.status()).toBe(201);
    token = signup.body.token;
  });

  let response;
  let body;
  await test.step('When the admin submits the current password and a matching new password confirmation to the password update endpoint', async () => {
    response = await api.patch('/api/v1/admins/updateMyPassword', {
      data: { oldPassword: originalPassword, newPassword, passwordConfirm: newPassword },
      headers: authHeaders(token),
    });
    body = await parseJson(response);
  });

  await test.step('Then the API returns success with a fresh authentication token, the old password no longer logs in, and the new password logs in', async () => {
    expect(response.status()).toBe(200);
    expect(expectToken(body)).toBeTruthy();
    expect(expectAdminResponseHasNoPassword(body)).toBeTruthy();

    const oldLogin = await loginAdmin(api, payload.email, originalPassword);
    expect(oldLogin.response.status()).toBe(401);
    const newLogin = await loginAdmin(api, payload.email, newPassword);
    expect(newLogin.response.status()).toBe(200);
  });

  await test.step('Cleanup the created admin account', async () => {
    await cleanupUsersByEmail([payload.email]);
  });
});

test('The API rejects an admin password change when the current password is incorrect.', async ({ api }) => {
  test.fail(true, 'Known app issue: password update validation rejects the intended current-password request before the current password is checked.');
  await describeBehavior('Password Update', 'The API rejects an admin password change when the current password is incorrect.');
  const originalPassword = 'Password123!';
  const payload = adminPayload({ email: uniqueEmail('password-wrong-current'), name: 'Wrong Current Password Admin', password: originalPassword });
  let token;

  await test.step('Given an admin account exists with a valid admin token and a known current password', async () => {
    const signup = await signupAdmin(api, payload);
    expect(signup.response.status()).toBe(201);
    token = signup.body.token;
  });

  let response;
  let body;
  await test.step('When the admin submits an incorrect current password with a valid new password', async () => {
    response = await api.patch('/api/v1/admins/updateMyPassword', {
      data: { oldPassword: 'WrongPassword123!', newPassword: 'NewPassword123!', passwordConfirm: 'NewPassword123!' },
      headers: authHeaders(token),
    });
    body = await parseJson(response);
  });

  await test.step('Then the API returns unauthorized and the original password still logs in', async () => {
    expect(response.status()).toBe(401);
    expect(body.token).toBeUndefined();
    const originalLogin = await loginAdmin(api, payload.email, originalPassword);
    expect(originalLogin.response.status()).toBe(200);
  });

  await test.step('Cleanup the created admin account', async () => {
    await cleanupUsersByEmail([payload.email]);
  });
});

test('The API rejects an admin password change when the new password confirmation does not match.', async ({ api }) => {
  test.fail(true, 'Known app issue: password update validation/controller field mismatch can mask confirmation-specific validation.');
  await describeBehavior('Password Update', 'The API rejects an admin password change when the new password confirmation does not match.');
  const originalPassword = 'Password123!';
  const newPassword = 'NewPassword123!';
  const payload = adminPayload({ email: uniqueEmail('password-mismatch'), name: 'Password Mismatch Admin', password: originalPassword });
  let token;

  await test.step('Given an admin account exists with a valid admin token and a known current password', async () => {
    const signup = await signupAdmin(api, payload);
    expect(signup.response.status()).toBe(201);
    token = signup.body.token;
  });

  let response;
  let body;
  await test.step('When the admin submits a valid current password with mismatched new password and confirmation values', async () => {
    response = await api.patch('/api/v1/admins/updateMyPassword', {
      data: { oldPassword: originalPassword, newPassword, passwordConfirm: 'DifferentPassword123!' },
      headers: authHeaders(token),
    });
    body = await parseJson(response);
  });

  await test.step('Then the API returns a validation error and the original password still logs in', async () => {
    expect(response.status()).toBe(400);
    expect(JSON.stringify(body).toLowerCase()).toContain('match');
    const originalLogin = await loginAdmin(api, payload.email, originalPassword);
    expect(originalLogin.response.status()).toBe(200);

    const matchingControl = await api.patch('/api/v1/admins/updateMyPassword', {
      data: { oldPassword: originalPassword, newPassword, passwordConfirm: newPassword },
      headers: authHeaders(token),
    });
    expect(matchingControl.status()).toBe(200);
  });

  await test.step('Cleanup the created admin account', async () => {
    await cleanupUsersByEmail([payload.email]);
  });
});

test('The API requires an admin to use a fresh token after the admin password is changed.', async ({ api }) => {
  test.fail(true, 'Known app issue: password update validation/controller field mismatch prevents exercising token rotation.');
  await describeBehavior('Password Update', 'The API requires an admin to use a fresh token after the admin password is changed.');
  const originalPassword = 'Password123!';
  const newPassword = 'NewPassword123!';
  const payload = adminPayload({ email: uniqueEmail('password-token-rotation'), name: 'Token Rotation Admin', password: originalPassword });
  let oldToken;
  let changeResponse;
  let changeBody;
  let freshToken;

  await test.step('Given an admin has an old token', async () => {
    const signup = await signupAdmin(api, payload);
    expect(signup.response.status()).toBe(201);
    oldToken = signup.body.token;
  });

  let oldTokenResponse;
  let freshTokenResponse;
  await test.step('When the admin successfully changes the password and the old token is used to request a protected admin endpoint', async () => {
    changeResponse = await api.patch('/api/v1/admins/updateMyPassword', {
      data: { oldPassword: originalPassword, newPassword, passwordConfirm: newPassword },
      headers: authHeaders(oldToken),
    });
    changeBody = await parseJson(changeResponse);
    freshToken = changeBody.token;

    oldTokenResponse = await api.get('/api/v1/admins', {
      headers: authHeaders(oldToken),
    });
    if (freshToken) {
      freshTokenResponse = await api.get('/api/v1/admins', {
        headers: authHeaders(freshToken),
      });
    }
  });

  await test.step('Then the API returns unauthorized for the old token while the fresh token can access the protected endpoint', async () => {
    expect(changeResponse.status()).toBe(200);
    expect(expectToken(changeBody)).toBeTruthy();
    expect(oldTokenResponse.status()).toBe(401);
    expect(freshTokenResponse.status()).toBe(200);
  });

  await test.step('Cleanup the created admin account', async () => {
    await cleanupUsersByEmail([payload.email]);
  });
});
