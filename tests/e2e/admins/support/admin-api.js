const fs = require('fs');
const path = require('path');

const allure = require('allure-js-commons');
const mongoose = require('mongoose');

const Admin = require('../../../../models/Staff/Admin');
const Teacher = require('../../../../models/Staff/Teacher');

const statePath = path.resolve(__dirname, '../.e2e-server-state.json');

let databaseConnectionPromise;

const readServerState = () => JSON.parse(fs.readFileSync(statePath, 'utf8'));

const connectToE2eDatabase = async () => {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!databaseConnectionPromise) {
    const { mongoUri } = readServerState();
    databaseConnectionPromise = mongoose.connect(mongoUri);
  }

  await databaseConnectionPromise;
};

const uniqueEmail = (prefix) =>
  `${prefix}.${Date.now()}.${Math.random().toString(16).slice(2)}@example.com`;

const adminPayload = (prefix, overrides = {}) => {
  const password = overrides.password || 'ValidPass123';
  return {
    name: overrides.name || 'Admin E2E User',
    email: overrides.email || uniqueEmail(prefix),
    password,
    passwordConfirm:
      Object.prototype.hasOwnProperty.call(overrides, 'passwordConfirm')
        ? overrides.passwordConfirm
        : password,
    ...overrides,
  };
};

const teacherPayload = (prefix, overrides = {}) => {
  const password = overrides.password || 'TeacherPass123';
  return {
    name: overrides.name || 'Teacher E2E User',
    email: overrides.email || uniqueEmail(prefix),
    password,
    passwordConfirm:
      Object.prototype.hasOwnProperty.call(overrides, 'passwordConfirm')
        ? overrides.passwordConfirm
        : password,
    ...overrides,
  };
};

const authHeaders = (token) => ({
  Authorization: `Bearer ${token}`,
});

const responseBody = async (response) => {
  const text = await response.text();
  if (!text) {
    return {};
  }

  try {
    return JSON.parse(text);
  } catch (error) {
    return { raw: text };
  }
};

const attachHttpEvidence = async (name, evidence) => {
  await allure.attachment(name, JSON.stringify(evidence, null, 2), allure.ContentType.JSON);
};

const annotateBehavior = async ({ behavior, subModule, priority }) => {
  await allure.description(behavior);
  await allure.feature('Admins');
  await allure.story(subModule);
  await allure.label('testType', 'API E2E');
  if (priority) {
    await allure.severity(priority.toLowerCase());
  }
};

const signupAdmin = async (request, payload) => request.post('/api/v1/admins/signup', { data: payload });

const loginAdmin = async (request, email, password) =>
  request.post('/api/v1/admins/login', {
    data: {
      email,
      password,
    },
  });

const createAuthenticatedAdmin = async (request, prefix, overrides = {}) => {
  const payload = adminPayload(prefix, overrides);
  const response = await signupAdmin(request, payload);
  const body = await responseBody(response);
  return {
    payload,
    response,
    body,
    token: body.token,
    adminId: body.user && body.user._id,
  };
};

const createTeacherViaAdmin = async (request, adminToken, prefix, overrides = {}) => {
  const payload = teacherPayload(prefix, overrides);
  const response = await request.post('/api/v1/teachers/signup-teacher', {
    headers: authHeaders(adminToken),
    data: payload,
  });
  const body = await responseBody(response);
  return {
    payload,
    response,
    body,
    token: body.token,
    teacherId: body.user && body.user._id,
  };
};

const cleanupAdminsByEmail = async (emails) => {
  const values = emails.filter(Boolean);
  if (!values.length) {
    return;
  }
  await connectToE2eDatabase();
  await Admin.deleteMany({ email: { $in: values } });
};

const cleanupTeachersByEmail = async (emails) => {
  const values = emails.filter(Boolean);
  if (!values.length) {
    return;
  }
  await connectToE2eDatabase();
  await Teacher.deleteMany({ email: { $in: values } });
};

const findAdminsByEmail = async (email) => {
  await connectToE2eDatabase();
  return Admin.find({ email }).lean();
};

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

module.exports = {
  adminPayload,
  annotateBehavior,
  attachHttpEvidence,
  authHeaders,
  cleanupAdminsByEmail,
  cleanupTeachersByEmail,
  createAuthenticatedAdmin,
  createTeacherViaAdmin,
  delay,
  findAdminsByEmail,
  loginAdmin,
  responseBody,
  signupAdmin,
  teacherPayload,
  uniqueEmail,
};
