import mongoose from 'mongoose';

import { Customer } from '../models/Customer.js';
import { createCrudService } from './crud.factory.js';
import { paginationMeta, parseListOptions } from '../utils/pagination.js';

const crud = createCrudService({
  Model: Customer,
  label: 'Customer',
  writableFields: [
    'name',
    'code',
    'contactName',
    'email',
    'phone',
    'address',
    'taxId',
    'notes',
    'isActive',
  ],
  searchFields: ['name', 'code', 'contactName', 'email', 'phone'],
});

export const {
  list: listCustomers,
  getById: getCustomerById,
  create: createCustomer,
  update: updateCustomer,
  remove: deleteCustomer,
  deactivate: deactivateCustomer,
} = crud;

/**
 * A customer's sales history. Sale arrives in Phase 6, so it is read from the
 * mongoose registry: before then this correctly reports no history, and it
 * starts returning records the moment that model is registered.
 */
export async function listCustomerSales(customerId, query = {}) {
  await getCustomerById(customerId); // 404 for an unknown customer

  const Sale = mongoose.models.Sale;
  const { page, limit, skip, sort } = parseListOptions(query);

  if (!Sale) {
    return { items: [], pagination: paginationMeta({ page, limit, total: 0 }) };
  }

  const filter = { customer: customerId };
  const [items, total] = await Promise.all([
    Sale.find(filter).sort(sort).skip(skip).limit(limit),
    Sale.countDocuments(filter),
  ]);

  return { items, pagination: paginationMeta({ page, limit, total }) };
}

/**
 * Totals for one customer, computed in MongoDB rather than by counting
 * documents in Node. Only confirmed sales count: a draft is not revenue, and a
 * cancelled one never was.
 */
export async function getCustomerSummary(customerId) {
  await getCustomerById(customerId);

  const Sale = mongoose.models.Sale;
  if (!Sale) return { totalSales: 0, totalRevenue: 0, lastPurchaseAt: null };

  const [summary] = await Sale.aggregate([
    {
      $match: {
        customer: new mongoose.Types.ObjectId(String(customerId)),
        status: 'confirmed',
      },
    },
    {
      $group: {
        _id: null,
        totalSales: { $sum: 1 },
        totalRevenue: { $sum: '$total' },
        lastPurchaseAt: { $max: '$createdAt' },
      },
    },
    { $project: { _id: 0 } },
  ]);

  return summary ?? { totalSales: 0, totalRevenue: 0, lastPurchaseAt: null };
}
