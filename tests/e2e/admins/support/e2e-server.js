const fs = require('fs');
const http = require('http');
const path = require('path');

const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'production';
process.env.JWT_SECRET_KEY = process.env.JWT_SECRET_KEY || 'admins-e2e-secret';
process.env.JWT_EXPIRES = process.env.JWT_EXPIRES || '1h';

const app = require('../../../../app');

const port = Number(process.env.E2E_PORT || 18080);
const statePath = path.resolve(__dirname, '../.e2e-server-state.json');

let mongoServer;
let httpServer;

const writeState = (mongoUri) => {
  fs.writeFileSync(
    statePath,
    JSON.stringify(
      {
        baseURL: `http://127.0.0.1:${port}`,
        mongoUri,
      },
      null,
      2
    )
  );
};

const removeState = () => {
  if (fs.existsSync(statePath)) {
    fs.unlinkSync(statePath);
  }
};

const shutdown = async () => {
  await new Promise((resolve) => {
    if (!httpServer) {
      resolve();
      return;
    }
    httpServer.close(() => resolve());
  });

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }

  if (mongoServer) {
    await mongoServer.stop();
  }

  removeState();
};

const start = async () => {
  removeState();
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri('school-management-admins-e2e');
  await mongoose.connect(mongoUri);
  writeState(mongoUri);

  httpServer = http.createServer(app);
  httpServer.listen(port, '127.0.0.1', () => {
    console.log(`Admins API E2E server listening on ${port}`);
  });
};

process.on('SIGINT', async () => {
  await shutdown();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await shutdown();
  process.exit(0);
});

start().catch(async (error) => {
  console.error(error);
  await shutdown();
  process.exit(1);
});
