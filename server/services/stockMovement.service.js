import mongoose from 'mongoose';

import { StockMovement, MOVEMENT_TYPES } from '../models/StockMovement.js';
import { applyStockChange } from './stock.service.js';
import { ApiError } from '../utils/ApiError.js';
import { paginationMeta, parseListOptions } from '../utils/pagination.js';

export async function listStockMovements(query = {}) {
  const { page, limit, skip, sort } = parseListOptions(query);
  const filter = {};

  if (query.product) {
    if (!mongoose.isValidObjectId(query.product)) {
      throw ApiError.badRequest('Invalid product id');
    }
    filter.product = query.product;
  }
  if (query.type) {
    if (!MOVEMENT_TYPES.includes(query.type)) throw ApiError.badRequest('Invalid movement type');
    filter.type = query.type;
  }
  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = new Date(query.from);
    if (query.to) filter.createdAt.$lte = new Date(query.to);
  }

  const [items, total] = await Promise.all([
    StockMovement.find(filter)
      .populate('product', 'name sku')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    StockMovement.countDocuments(filter),
  ]);

  return { items, pagination: paginationMeta({ page, limit, total }) };
}

export async function adjustStock({ product, quantity, reason = '' }) {
  return applyStockChange({
    productId: product,
    delta: Number(quantity),
    type: 'adjustment',
    referenceType: 'Manual',
    reason,
  });
}

export default { listStockMovements, adjustStock };
