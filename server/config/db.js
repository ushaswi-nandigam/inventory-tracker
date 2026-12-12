import mongoose from 'mongoose';

import { env, missingEnv } from './env.js';

/**
 * Describes a connection string without leaking it: host and database only,
 * never the user or password. Used for log lines.
 */
export function describeUri(uri) {
  try {
    const parsed = new URL(uri);
    const database = parsed.pathname.replace(/^\//, '') || '(default)';
    return `${parsed.host}/${database}`;
  } catch {
    return '(unparseable connection string)';
  }
}

/**
 * Connects to MongoDB. Throws rather than exiting, so tests and the AI
 * assistant can handle an unavailable database instead of killing the process.
 */
export async function connectDB() {
  const missing = missingEnv(['mongodbUri']);
  if (missing.length > 0) {
    throw new Error('MONGODB_URI is not set in the root .env file.');
  }

  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(env.mongodbUri, {
    serverSelectionTimeoutMS: 10_000,
  });

  console.log(`MongoDB connected: ${describeUri(env.mongodbUri)}`);
  return conn;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}

export function connectionState() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const readyState = mongoose.connection.readyState;
  return { readyState, state: states[readyState] ?? 'unknown' };
}
