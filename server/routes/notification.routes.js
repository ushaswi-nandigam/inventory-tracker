import { Router } from 'express';
import { param } from 'express-validator';

import * as controller from '../controllers/notification.controller.js';

const router = Router();

router.get('/', controller.list);
router.get('/count', controller.count);
router.patch(
  '/:key/acknowledge',
  param('key').trim().notEmpty().withMessage('Notification key is required'),
  controller.acknowledge,
);

export default router;
