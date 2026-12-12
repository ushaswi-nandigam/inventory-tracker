import * as stockMovementService from '../services/stockMovement.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { assertValid } from '../utils/validate.js';

export const list = asyncHandler(async (req, res) => {
  assertValid(req);
  const { items, pagination } = await stockMovementService.listStockMovements(req.query);
  res.json({ success: true, data: items, pagination });
});

export const adjustment = asyncHandler(async (req, res) => {
  assertValid(req);
  const result = await stockMovementService.adjustStock(req.body);
  res.json({ success: true, data: result });
});
