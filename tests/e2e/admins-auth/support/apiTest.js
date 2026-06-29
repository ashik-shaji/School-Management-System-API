const base = require('@playwright/test');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const Admin = require('../../../../models/Staff/Admin');
const Teacher = require('../../../../models/Staff/Teacher');

process.env.NODE_ENV = 'production';
process.env.JWT_SECRET_KEY = process.env.JWT_SECRET_KEY || 'admins-auth-e2e-secret';
process.env.JWT_EXPIRES = process.env.JWT_EXPIRES || '2h';

const app = require('../../../../app');

async function startIsolatedApi() {
  const mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri(), {
    dbName: 'school_management_admins_auth_e2e',
  });

  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });

  const address = server.address();
  return {
    baseURL: `http://127.0.0.1:${address.port}`,
    mongo,
    server,
  };
}

async function stopIsolatedApi(state) {
  if (!state) return;
  await new Promise((resolve, reject) => {
    state.server.close((error) => (error ? reject(error) : resolve()));
  });
  await mongoose.disconnect();
  await state.mongo.stop();
}

const test = base.test.extend({
  apiState: [
    async ({}, use) => {
      const state = await startIsolatedApi();
      await use(state);
      await stopIsolatedApi(state);
    },
    { scope: 'worker' },
  ],

  api: async ({ playwright, apiState }, use) => {
    const request = await playwright.request.newContext({
      baseURL: apiState.baseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
    });

    await use(request);
    await request.dispose();
  },
});

test.afterEach(async () => {
  if (mongoose.connection.readyState !== 1) return;
  await Promise.all([
    Admin.deleteMany({ email: /@e2e\.example\.com$/ }),
    Teacher.deleteMany({ email: /@e2e\.example\.com$/ }),
  ]);
});

module.exports = {
  expect: base.expect,
  test,
};
