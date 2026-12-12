import { Router } from 'express';
import { body } from 'express-validator';

import * as controller from '../controllers/ai.controller.js';

const router = Router();

router.post(
  '/chat',
  body('message')
    .isString()
    .withMessage('Message must be text')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Message is required')
    .bail()
    .isLength({ max: 4000 })
    .withMessage('Message cannot exceed 4000 characters'),
  body('history').optional().isArray({ max: 10 }).withMessage('History can contain at most 10 turns'),
  body('history.*.role')
    .if((_, { req }) => Array.isArray(req.body.history))
    .isIn(['user', 'assistant'])
    .withMessage('History roles must be user or assistant'),
  body('history.*.content')
    .if((_, { req }) => Array.isArray(req.body.history))
    .isString()
    .withMessage('History content must be text')
    .bail()
    .isLength({ min: 1, max: 2000 })
    .withMessage('History content must be between 1 and 2000 characters'),
  controller.chat,
);

export default router;
