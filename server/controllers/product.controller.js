import { validationResult } from 'express-validator';

import * as productService from '../services/product.service.js';
import { applyStockChange } from '../services/stock.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Turns express-validator's result into the same error shape as everything else.
 *
 * A bad path parameter and a bad payload are different failures: `/products/xyz`
 * is a malformed request line (400), while a well-formed URL carrying an invalid
 * body is unprocessable (422). Collapsing both into one status would make a
 * typo'd id look like a validation problem with the data.
 */
export function assertValid(req) {
  const result = validationResult(req);
  if (result.isEmpty()) return;

  const errors = result.array();
  const status = errors.some((e) => e.location === 'params') ? 400 : 422;

  throw new ApiError(
    status,
    'Validation failed',
    errors.map((e) => ({ field: e.path, message: e.msg })),
  );
}

export const list = asyncHandler(async (req, res) => {
  const { items, pagination } = await productService.listProducts(req.query);
  res.json({ success: true, data: items, pagination });
});

export const lowStock = asyncHandler(async (req, res) => {
  const items = await productService.listLowStockProducts();
  res.json({ success: true, data: items, count: items.length });
});

export const categories = asyncHandler(async (req, res) => {
  const data = await productService.listCategories();
  res.json({ success: true, data });
});

export const getOne = asyncHandler(async (req, res) => {
  const product = await productService.getProductById(req.params.id);
  res.json({ success: true, data: product });
});

export const create = asyncHandler(async (req, res) => {
  assertValid(req);
  const product = await productService.createProduct(req.body);
  res.status(201).json({ success: true, data: product });
});

export const update = asyncHandler(async (req, res) => {
  assertValid(req);
  const product = await productService.updateProduct(req.params.id, req.body);
  res.json({ success: true, data: product });
});

export const remove = asyncHandler(async (req, res) => {
  const result = await productService.deleteProduct(req.params.id);
  res.json({ success: true, data: result, message: 'Product deleted' });
});

export const deactivate = asyncHandler(async (req, res) => {
  const product = await productService.deactivateProduct(req.params.id);
  res.json({ success: true, data: product, message: 'Product deactivated' });
});

/**
 * Manual stock correction. Goes through the stock service like every other
 * stock change, so it is guarded and audited identically.
 */
export const adjustStock = asyncHandler(async (req, res) => {
  assertValid(req);

  const { product, movement } = await applyStockChange({
    productId: req.params.id,
    delta: Number(req.body.quantity),
    type: 'adjustment',
    referenceType: 'Manual',
    reason: req.body.reason ?? 'Manual adjustment',
  });

  res.json({ success: true, data: { product, movement } });
});
