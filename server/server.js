import { createApp } from './app.js';
import { env, ROOT_ENV_PATH } from './config/env.js';
import { connectDB } from './config/db.js';

async function start() {
  console.log(`IntelliStock API starting (${env.nodeEnv})`);
  console.log(`Environment loaded from: ${ROOT_ENV_PATH}`);

  try {
    await connectDB();
  } catch (err) {
    // Started, but unusable. Say so clearly and stop: a server that answers
    // requests with silent database failures is worse than one that refuses.
    console.error(`Database connection failed: ${err.message}`);
    console.error(
      'Check MONGODB_URI in the root .env, that your IP is on the Atlas ' +
        'Network Access list, and that special characters in the password are ' +
        'percent-encoded.',
    );
    process.exit(1);
  }

  createApp().listen(env.port, () => {
    console.log(`API listening on http://localhost:${env.port}`);
    console.log(`Health check: http://localhost:${env.port}/api/health`);
  });
}

start();
