import { Router } from 'express';
import { body, query } from 'express-validator';

import * as controller from '../controllers/stockMovement.controller.js';

const router = Router();

router.get(
  '/',
  query('product').optional().isMongoId().withMessage('Invalid product id'),
  query('type').optional().isIn(['purchase', 'sale', 'adjustment']).withMessage('Invalid type'),
  query('from').optional().isISO8601().withMessage('Invalid start date'),
  query('to').optional().isISO8601().withMessage('Invalid end date'),
  controller.list,
);

router.post(
  '/adjustment',
  body('product').isMongoId().withMessage('A valid product is required'),
  body('quantity')
    .isInt()
    .withMessage('Quantity must be a whole number')
    .custom((value) => Number(value) !== 0)
    .withMessage('Quantity cannot be zero'),
  body('reason').optional().isString().withMessage('Reason must be text'),
  controller.adjustment,
);

export default router;
