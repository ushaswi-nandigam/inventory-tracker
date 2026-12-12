import { Router } from 'express';
import { body, param, query } from 'express-validator';

import * as controller from '../controllers/purchase.controller.js';

const router = Router();
const objectId = param('id').isMongoId().withMessage('Invalid id');

const itemRules = (optional = false) => [
  ...(optional ? [body('items').optional()] : [body('items').isArray({ min: 1 })]),
  body('items.*.product')
    .if((_, { req }) => !optional || req.body.items !== undefined)
    .isMongoId()
    .withMessage('Each item must reference a valid product'),
  body('items.*.quantity')
    .if((_, { req }) => !optional || req.body.items !== undefined)
    .isInt({ min: 1 })
    .withMessage('Quantity must be a positive whole number'),
  body('items.*.unitPrice')
    .if((_, { req }) => !optional || req.body.items !== undefined)
    .isFloat({ min: 0 })
    .withMessage('Unit price must be zero or more'),
];

const createRules = [
  body('supplier').isMongoId().withMessage('A valid supplier is required'),
  ...itemRules(),
  body('notes').optional().isString().withMessage('Notes must be text'),
];

const updateRules = [
  body('supplier').optional().isMongoId().withMessage('A valid supplier is required'),
  ...itemRules(true),
  body('notes').optional().isString().withMessage('Notes must be text'),
];

router
  .route('/')
  .get(
    query('status')
      .optional()
      .isIn(['draft', 'ordered', 'received', 'cancelled'])
      .withMessage('Invalid purchase status'),
    query('supplier').optional().isMongoId().withMessage('Invalid supplier id'),
    controller.list,
  )
  .post(createRules, controller.create);

router.post('/:id/order', objectId, controller.order);
router.post('/:id/receive', objectId, controller.receive);
router.post('/:id/cancel', objectId, controller.cancel);

router
  .route('/:id')
  .get(objectId, controller.getOne)
  .put(objectId, updateRules, controller.update);

export default router;
