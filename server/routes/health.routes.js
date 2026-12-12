import { Router } from 'express';

import { connectionState } from '../config/db.js';
import { env, missingEnv } from '../config/env.js';

const router = Router();

/**
 * GET /api/health
 *
 * Reports the process, the database and whether Gemini is configured as three
 * separate facts, so an Atlas problem is never mistaken for a code problem.
 * Reports only whether each secret is PRESENT, never its value.
 */
router.get('/', (req, res) => {
  const database = connectionState();

  res.json({
    success: true,
    status: 'ok',
    environment: env.nodeEnv,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database,
    config: {
      mongodbUriConfigured: missingEnv(['mongodbUri']).length === 0,
      geminiKeyConfigured: missingEnv(['geminiApiKey']).length === 0,
      geminiModel: env.geminiModel,
    },
  });
});

export default router;
