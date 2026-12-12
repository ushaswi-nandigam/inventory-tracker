import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';

import { Product } from '../models/Product.js';
import { Purchase, PURCHASE_STATUSES } from '../models/Purchase.js';
import { Supplier } from '../models/Supplier.js';
import { applyStockChanges } from './stock.service.js';
import { ApiError } from '../utils/ApiError.js';
import { buildSearchFilter, paginationMeta, parseListOptions } from '../utils/pagination.js';

function prepareItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw ApiError.unprocessable('A purchase must contain at least one item');
  }

  return items.map((item) => {
    if (!mongoose.isValidObjectId(item.product)) {
      throw ApiError.unprocessable('Each purchase item must reference a valid product');
    }
    if (!Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1) {
      throw ApiError.unprocessable('Purchase quantities must be positive whole numbers');
    }
    if (!Number.isFinite(Number(item.unitPrice)) || Number(item.unitPrice) < 0) {
      throw ApiError.unprocessable('Purchase unit prices must be zero or more');
    }

    return {
      product: item.product,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
    };
  });
}

function calculateTotals(items) {
  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  return { subtotal, total: subtotal };
}

function populatePurchase(purchase) {
  return Purchase.populate(purchase, [
    { path: 'supplier', select: 'name code' },
    { path: 'items.product', select: 'name sku unit' },
  ]);
}

async function ensureSupplier(supplierId) {
  if (!mongoose.isValidObjectId(supplierId)) {
    throw ApiError.unprocessable('A valid supplier is required');
  }
  if (!(await Supplier.exists({ _id: supplierId }))) {
    throw ApiError.notFound('Supplier not found');
  }
}

async function ensureProducts(items) {
  const ids = [...new Set(items.map((item) => String(item.product)))];
  const count = await Product.countDocuments({ _id: { $in: ids } });
  if (count !== ids.length) throw ApiError.notFound('One or more products were not found');
}

function makePurchaseNumber() {
  return `PUR-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString('hex').toUpperCase()}`;
}

export async function listPurchases(query = {}) {
  const { page, limit, skip, sort } = parseListOptions(query);
  const filter = {};

  if (query.status) {
    if (!PURCHASE_STATUSES.includes(query.status)) {
      throw ApiError.badRequest('Invalid purchase status');
    }
    filter.status = query.status;
  }
  if (query.supplier) filter.supplier = query.supplier;

  const search = buildSearchFilter(query.search, ['purchaseNumber']);
  if (search) Object.assign(filter, search);

  const [items, total] = await Promise.all([
    Purchase.find(filter)
      .populate('supplier', 'name code')
      .populate('items.product', 'name sku unit')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Purchase.countDocuments(filter),
  ]);

  return { items, pagination: paginationMeta({ page, limit, total }) };
}

export async function getPurchaseById(id) {
  const purchase = await Purchase.findById(id);
  if (!purchase) throw ApiError.notFound('Purchase not found');
  return populatePurchase(purchase);
}

export async function createPurchase(body) {
  await ensureSupplier(body.supplier);
  const items = prepareItems(body.items);
  await ensureProducts(items);
  const totals = calculateTotals(items);

  const purchase = await Purchase.create({
    purchaseNumber: makePurchaseNumber(),
    supplier: body.supplier,
    items,
    ...totals,
    notes: body.notes ?? '',
  });
  return populatePurchase(purchase);
}

export async function updatePurchase(id, body) {
  const purchase = await Purchase.findById(id);
  if (!purchase) throw ApiError.notFound('Purchase not found');
  if (purchase.status !== 'draft') {
    throw ApiError.conflict('Only draft purchases can be edited');
  }

  if (body.supplier !== undefined) {
    await ensureSupplier(body.supplier);
    purchase.supplier = body.supplier;
  }
  if (body.items !== undefined) {
    const items = prepareItems(body.items);
    await ensureProducts(items);
    purchase.items = items;
    Object.assign(purchase, calculateTotals(items));
  }
  if (body.notes !== undefined) purchase.notes = body.notes;

  await purchase.save();
  return populatePurchase(purchase);
}

export async function orderPurchase(id) {
  const purchase = await Purchase.findOneAndUpdate(
    { _id: id, status: 'draft' },
    { $set: { status: 'ordered' } },
    { returnDocument: 'after', runValidators: true },
  );
  if (purchase) return populatePurchase(purchase);

  if (!(await Purchase.exists({ _id: id }))) throw ApiError.notFound('Purchase not found');
  throw ApiError.conflict('Only draft purchases can be ordered');
}

/** Adds a received purchase's items to stock, then records that it landed. */
async function applyPurchaseReceipt(purchase) {
  try {
    await applyStockChanges(
      purchase.items.map((item) => ({
        productId: item.product,
        delta: item.quantity,
        type: 'purchase',
        referenceType: 'Purchase',
        referenceId: purchase._id,
        reason: `Received ${purchase.purchaseNumber}`,
      })),
    );
  } catch (error) {
    await Purchase.updateOne(
      { _id: purchase._id, status: 'received', stockApplied: false },
      { $set: { status: 'ordered', receivedAt: null } },
    );
    throw error;
  }

  // Record completion, but only while the purchase is still 'received'. If it
  // was cancelled underneath us the stock we just added would be orphaned, so
  // take it back out rather than leaving a silent surplus.
  const completed = await Purchase.updateOne(
    { _id: purchase._id, status: 'received' },
    { $set: { stockApplied: true } },
  );

  if (completed.matchedCount === 0) {
    await applyStockChanges(
      purchase.items.map((item) => ({
        productId: item.product,
        delta: -item.quantity,
        type: 'adjustment',
        referenceType: 'Purchase',
        referenceId: purchase._id,
        reason: `Reversed ${purchase.purchaseNumber}: no longer received`,
      })),
    );
    throw ApiError.conflict('Purchase status changed while receiving; reload and try again');
  }
}

export async function receivePurchase(id) {
  const purchase = await Purchase.findOneAndUpdate(
    // stockApplied: false is part of the guard, so a receive can never be
    // applied twice even if the status were somehow reset.
    { _id: id, status: 'ordered', stockApplied: false },
    { $set: { status: 'received', receivedAt: new Date() } },
    { returnDocument: 'after' },
  );

  if (!purchase) {
    const existing = await Purchase.findById(id).select('status stockApplied items purchaseNumber');
    if (!existing) throw ApiError.notFound('Purchase not found');
    if (existing.status === 'cancelled') {
      throw ApiError.conflict('Cannot receive a cancelled purchase');
    }

    // Deliberately NOT auto-completing a `received` purchase whose
    // stockApplied is false. From here that state is indistinguishable from
    // "another request is applying the stock right now", and retrying on top
    // of an in-flight application adds the goods twice — a worse failure than
    // the stuck purchase it would rescue. The remedy is a manual stock
    // adjustment, which is audited; the error below says so.
    if (existing.status === 'received') throw ApiError.conflict('Purchase already received');
    throw ApiError.conflict('Purchase must be ordered before receiving');
  }

  await applyPurchaseReceipt(purchase);
  return populatePurchase(await Purchase.findById(purchase._id));
}

export async function cancelPurchase(id) {
  const purchase = await Purchase.findOneAndUpdate(
    { _id: id, status: { $in: ['draft', 'ordered'] } },
    { $set: { status: 'cancelled' } },
    { returnDocument: 'after' },
  );
  if (purchase) return populatePurchase(purchase);

  const existing = await Purchase.findById(id).select('status stockApplied');
  if (!existing) throw ApiError.notFound('Purchase not found');
  if (existing.status === 'received') {
    throw ApiError.conflict(
      existing.stockApplied
        ? 'A received purchase cannot be cancelled. Use a stock adjustment to correct it.'
        : 'This purchase is marked received but its stock was never added. ' +
            'Receive it again to complete it before cancelling.',
    );
  }
  throw ApiError.conflict('Purchase already cancelled');
}

export default {
  listPurchases,
  getPurchaseById,
  createPurchase,
  updatePurchase,
  orderPurchase,
  receivePurchase,
  cancelPurchase,
};
