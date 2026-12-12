import { Router } from 'express';

import healthRoutes from './health.routes.js';
import productRoutes from './product.routes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/products', productRoutes);

// Later phases mount here: /suppliers, /customers, /purchases, /sales,
// /stock-movements, /notifications, /dashboard, /ai

export default router;
