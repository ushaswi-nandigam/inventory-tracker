import mongoose from 'mongoose';

import { Supplier } from '../models/Supplier.js';
import { createCrudService } from './crud.factory.js';
import { paginationMeta, parseListOptions } from '../utils/pagination.js';

const crud = createCrudService({
  Model: Supplier,
  label: 'Supplier',
  writableFields: [
    'name',
    'code',
    'contactName',
    'email',
    'phone',
    'address',
    'notes',
    'isActive',
  ],
  searchFields: ['name', 'code', 'contactName', 'email'],
});

export const {
  list: listSuppliers,
  getById: getSupplierById,
  create: createSupplier,
  update: updateSupplier,
  remove: deleteSupplier,
  deactivate: deactivateSupplier,
} = crud;

/**
 * A supplier's purchase history.
 *
 * Purchase arrives in Phase 5, so the model is read from the mongoose registry
 * rather than imported: before it exists this correctly reports no history,
 * and it starts returning real records the moment that model is registered.
 */
export async function listSupplierPurchases(supplierId, query = {}) {
  await getSupplierById(supplierId); // 404 for an unknown supplier

  const Purchase = mongoose.models.Purchase;
  const { page, limit, skip, sort } = parseListOptions(query);

  if (!Purchase) {
    return { items: [], pagination: paginationMeta({ page, limit, total: 0 }) };
  }

  const filter = { supplier: supplierId };
  const [items, total] = await Promise.all([
    Purchase.find(filter).sort(sort).skip(skip).limit(limit),
    Purchase.countDocuments(filter),
  ]);

  return { items, pagination: paginationMeta({ page, limit, total }) };
}

/**
 * The products this supplier has actually supplied, derived from purchase
 * history rather than stored on the supplier. Storing the association twice
 * would mean two places to keep in step, and one of them would be wrong.
 */
export async function listSupplierProducts(supplierId) {
  await getSupplierById(supplierId);

  const Purchase = mongoose.models.Purchase;
  if (!Purchase) return [];

  return Purchase.aggregate([
    { $match: { supplier: new mongoose.Types.ObjectId(String(supplierId)) } },
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.product',
        totalQuantity: { $sum: '$items.quantity' },
        lastPurchasedAt: { $max: '$createdAt' },
      },
    },
    {
      $lookup: {
        from: 'products',
        localField: '_id',
        foreignField: '_id',
        as: 'product',
      },
    },
    { $unwind: '$product' },
    {
      $project: {
        _id: 0,
        product: { _id: 1, name: 1, sku: 1, category: 1 },
        totalQuantity: 1,
        lastPurchasedAt: 1,
      },
    },
    { $sort: { totalQuantity: -1 } },
  ]);
}
