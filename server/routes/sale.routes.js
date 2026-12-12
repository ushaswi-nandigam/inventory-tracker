import { Router } from 'express';
import { body, param, query } from 'express-validator';

import * as controller from '../controllers/sale.controller.js';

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
  body('customer').isMongoId().withMessage('A valid customer is required'),
  ...itemRules(),
  body('notes').optional().isString().withMessage('Notes must be text'),
];

const updateRules = [
  body('customer').optional().isMongoId().withMessage('A valid customer is required'),
  ...itemRules(true),
  body('notes').optional().isString().withMessage('Notes must be text'),
];

router
  .route('/')
  .get(
    query('status')
      .optional()
      .isIn(['draft', 'confirmed', 'cancelled'])
      .withMessage('Invalid sale status'),
    query('customer').optional().isMongoId().withMessage('Invalid customer id'),
    controller.list,
  )
  .post(createRules, controller.create);

router.post('/:id/confirm', objectId, controller.confirm);
router.post('/:id/cancel', objectId, controller.cancel);

router
  .route('/:id')
  .get(objectId, controller.getOne)
  .put(objectId, updateRules, controller.update);

export default router;
