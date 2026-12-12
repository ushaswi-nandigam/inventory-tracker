import mongoose from 'mongoose';

import { env } from '../../config/env.js';

/**
 * Connects the test suite to MONGODB_TEST_URI.
 *
 * Refuses to run against the application database. These helpers delete data,
 * so pointing them at MONGODB_URI would wipe real inventory — the check below
 * is the difference between a test run and an accident.
 */
export async function connectTestDB() {
  if (!env.mongodbTestUri) {
    throw new Error(
      'MONGODB_TEST_URI is not set in the root .env. It must name a different ' +
        'database from MONGODB_URI, because the tests drop collections.',
    );
  }

  if (env.mongodbTestUri === env.mongodbUri) {
    throw new Error(
      'MONGODB_TEST_URI must not equal MONGODB_URI — the tests would destroy real data.',
    );
  }

  const dbName = new URL(env.mongodbTestUri).pathname.replace(/^\//, '');
  if (!dbName) {
    throw new Error('MONGODB_TEST_URI must include a database name.');
  }

  await mongoose.connect(env.mongodbTestUri, { serverSelectionTimeoutMS: 15_000 });
  return mongoose.connection;
}

/** Empties every collection, leaving indexes in place. */
export async function clearTestDB() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

export async function disconnectTestDB() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
