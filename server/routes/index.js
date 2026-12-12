import { Router } from 'express';

import healthRoutes from './health.routes.js';

const router = Router();

router.use('/health', healthRoutes);

// Later phases mount here: /products, /suppliers, /customers, /purchases,
// /sales, /stock-movements, /notifications, /dashboard, /ai

export default router;
