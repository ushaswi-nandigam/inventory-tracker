import { Router } from 'express';
import { body, param } from 'express-validator';

import * as controller from '../controllers/product.controller.js';

const router = Router();

const objectId = (name) => param(name).isMongoId().withMessage('Invalid id');

const productRules = (optional = false) => {
  const maybe = (chain) => (optional ? chain.optional() : chain);
  return [
    maybe(body('name').trim().notEmpty().withMessage('Name is required')),
    maybe(body('sku').trim().notEmpty().withMessage('SKU is required')),
    maybe(body('category').trim().notEmpty().withMessage('Category is required')),
    maybe(
      body('purchasePrice')
        .isFloat({ min: 0 })
        .withMessage('Purchase price must be 0 or more'),
    ),
    maybe(
      body('sellingPrice').isFloat({ min: 0 }).withMessage('Selling price must be 0 or more'),
    ),
    body('reorderLevel')
      .optional()
      .isInt({ min: 0 })
      .withMessage('Reorder level must be 0 or more'),
    body('expiryDate').optional({ values: 'null' }).isISO8601().withMessage('Invalid date'),
    body('unit').optional().trim().notEmpty().withMessage('Unit cannot be empty'),
  ];
};

// Static segments before /:id, or "low-stock" would be read as an id.
router.get('/low-stock', controller.lowStock);
router.get('/categories', controller.categories);

router.route('/').get(controller.list).post(productRules(), controller.create);

router
  .route('/:id')
  .get(objectId('id'), controller.getOne)
  .put(objectId('id'), productRules(true), controller.update)
  .delete(objectId('id'), controller.remove);

router.patch('/:id/deactivate', objectId('id'), controller.deactivate);

router.post(
  '/:id/adjust-stock',
  objectId('id'),
  body('quantity')
    .isInt()
    .withMessage('Quantity must be a whole number')
    .custom((v) => Number(v) !== 0)
    .withMessage('Quantity cannot be zero'),
  body('reason').optional().trim(),
  controller.adjustStock,
);

export default router;
