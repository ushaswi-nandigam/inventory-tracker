import { Router } from 'express';
import { body, param } from 'express-validator';

import * as controller from '../controllers/customer.controller.js';

const router = Router();

const objectId = param('id').isMongoId().withMessage('Invalid id');

const rules = (optional = false) => {
  const maybe = (chain) => (optional ? chain.optional() : chain);
  return [
    maybe(body('name').trim().notEmpty().withMessage('Name is required')),
    maybe(body('code').trim().notEmpty().withMessage('Customer code is required')),
    body('email').optional({ values: 'falsy' }).isEmail().withMessage('Invalid email address'),
    body('phone').optional().trim(),
    body('contactName').optional().trim(),
    body('address').optional().trim(),
    body('taxId').optional().trim(),
  ];
};

router.route('/').get(controller.list).post(rules(), controller.create);

router
  .route('/:id')
  .get(objectId, controller.getOne)
  .put(objectId, rules(true), controller.update)
  .delete(objectId, controller.remove);

router.patch('/:id/deactivate', objectId, controller.deactivate);
router.get('/:id/sales', objectId, controller.sales);
router.get('/:id/summary', objectId, controller.summary);

export default router;
