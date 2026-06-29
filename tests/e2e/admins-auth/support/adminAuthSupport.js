const { allure } = require('allure-playwright');
const Admin = require('../../../../models/Staff/Admin');
const Teacher = require('../../../../models/Staff/Teacher');

const RUN_ID = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function uniqueEmail(label) {
  return `${label}-${RUN_ID}-${Math.random().toString(36).slice(2, 8)}@e2e.example.com`;
}

function adminPayload(overrides = {}) {
  const password = overrides.password || 'Password123!';
  return Object.assign({}, {
    name: overrides.name || 'E2E Admin',
    email: overrides.email || uniqueEmail('admin'),
    password,
    passwordConfirm: overrides.passwordConfirm || password,
  }, overrides);
}

function teacherPayload(overrides = {}) {
  const password = overrides.password || 'Password123!';
  return Object.assign({}, {
    name: overrides.name || 'E2E Teacher',
    email: overrides.email || uniqueEmail('teacher'),
    password,
    passwordConfirm: overrides.passwordConfirm || password,
  }, overrides);
}

async function describeBehavior(subModule, behaviorStatement) {
  await allure.parentSuite('Backend API E2E');
  await allure.suite('Admins/auth');
  await allure.subSuite(subModule);
  await allure.feature('Admins/auth');
  await allure.story(subModule);
  await allure.description(behaviorStatement);
}

function authHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
  };
}

async function parseJson(response) {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch (error) {
    return { rawBody: text };
  }
}

async function signupAdmin(api, payload = adminPayload()) {
  const response = await api.post('/api/v1/admins/signup', { data: payload });
  const body = await parseJson(response);
  return { body, payload, response };
}

async function loginAdmin(api, email, password) {
  const response = await api.post('/api/v1/admins/login', {
    data: { email, password },
  });
  const body = await parseJson(response);
  return { body, response };
}

async function signupTeacher(api, token, payload = teacherPayload()) {
  const response = await api.post('/api/v1/teachers/signup-teacher', {
    data: payload,
    headers: authHeaders(token),
  });
  const body = await parseJson(response);
  return { body, payload, response };
}

async function cleanupUsersByEmail(emails) {
  const cleanEmails = emails.filter(Boolean);
  if (!cleanEmails.length) return;
  await Promise.all([
    Admin.deleteMany({ email: { $in: cleanEmails } }),
    Teacher.deleteMany({ email: { $in: cleanEmails } }),
  ]);
}

function expectToken(body) {
  return body && typeof body.token === 'string' && body.token.length > 20;
}

function hasOwnPasswordField(value) {
  return Boolean(value && Object.prototype.hasOwnProperty.call(value, 'password'));
}

function expectAdminResponseHasNoPassword(body) {
  if (body.user && hasOwnPasswordField(body.user)) return false;
  if (body.admin && hasOwnPasswordField(body.admin)) return false;
  if (body.updatedadmin && hasOwnPasswordField(body.updatedadmin)) return false;
  if (Array.isArray(body.admins)) {
    return body.admins.every((admin) => !hasOwnPasswordField(admin));
  }
  return true;
}

module.exports = {
  adminPayload,
  authHeaders,
  cleanupUsersByEmail,
  describeBehavior,
  expectAdminResponseHasNoPassword,
  expectToken,
  loginAdmin,
  parseJson,
  signupAdmin,
  signupTeacher,
  teacherPayload,
  uniqueEmail,
};
