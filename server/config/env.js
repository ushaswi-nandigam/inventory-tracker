import path from 'node:path';
import { fileURLToPath } from 'node:url';

import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));

/**
 * The single root .env, resolved relative to THIS file rather than to
 * process.cwd(). That is what lets `npm run dev --prefix server`, `node
 * server/server.js` and a test runner started from anywhere all read the same
 * configuration, instead of silently finding nothing.
 */
export const ROOT_ENV_PATH = path.resolve(here, '..', '..', '.env');

dotenv.config({ path: ROOT_ENV_PATH });

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 5000),
  clientUrl: process.env.CLIENT_URL ?? 'http://localhost:5173',
  mongodbUri: process.env.MONGODB_URI ?? '',
  // Separate database on the same cluster, used only by the test suite.
  // Tests drop collections, so they must never point at MONGODB_URI.
  mongodbTestUri: process.env.MONGODB_TEST_URI ?? '',
  geminiApiKey: process.env.GEMINI_API_KEY ?? '',
  geminiModel: process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite',
};

export const isProduction = env.nodeEnv === 'production';

/**
 * Checks that the named variables are present, without ever revealing a value.
 * Returns the missing names so callers can decide whether to exit or degrade.
 */
export function missingEnv(keys) {
  return keys.filter((key) => {
    const value = env[key];
    return value === undefined || value === null || value === '';
  });
}
