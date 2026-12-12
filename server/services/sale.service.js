import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';

import { Customer } from '../models/Customer.js';
import { Product } from '../models/Product.js';
import { Sale, SALE_STATUSES } from '../models/Sale.js';
import { applyStockChanges } from './stock.service.js';
import { ApiError } from '../utils/ApiError.js';
import { buildSearchFilter, paginationMeta, parseListOptions } from '../utils/pagination.js';

function prepareItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw ApiError.unprocessable('A sale must contain at least one item');
  }

  return items.map((item) => {
    if (!mongoose.isValidObjectId(item.product)) {
      throw ApiError.unprocessable('Each sale item must reference a valid product');
    }
    if (!Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1) {
      throw ApiError.unprocessable('Sale quantities must be positive whole numbers');
    }
    if (!Number.isFinite(Number(item.unitPrice)) || Number(item.unitPrice) < 0) {
      throw ApiError.unprocessable('Sale unit prices must be zero or more');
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

function populateSale(sale) {
  return Sale.populate(sale, [
    { path: 'customer', select: 'name code' },
    { path: 'items.product', select: 'name sku unit' },
  ]);
}

async function ensureCustomer(customerId) {
  if (!mongoose.isValidObjectId(customerId)) {
    throw ApiError.unprocessable('A valid customer is required');
  }
  if (!(await Customer.exists({ _id: customerId }))) {
    throw ApiError.notFound('Customer not found');
  }
}

async function ensureProducts(items) {
  const ids = [...new Set(items.map((item) => String(item.product)))];
  const count = await Product.countDocuments({ _id: { $in: ids } });
  if (count !== ids.length) throw ApiError.notFound('One or more products were not found');
}

function makeSaleNumber() {
  return `SALE-${Date.now().toString(36).toUpperCase()}-${randomBytes(4).toString('hex').toUpperCase()}`;
}

export async function listSales(query = {}) {
  const { page, limit, skip, sort } = parseListOptions(query);
  const filter = {};

  if (query.status) {
    if (!SALE_STATUSES.includes(query.status)) throw ApiError.badRequest('Invalid sale status');
    filter.status = query.status;
  }
  if (query.customer) filter.customer = query.customer;

  const search = buildSearchFilter(query.search, ['saleNumber']);
  if (search) Object.assign(filter, search);

  const [items, total] = await Promise.all([
    Sale.find(filter)
      .populate('customer', 'name code')
      .populate('items.product', 'name sku unit')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Sale.countDocuments(filter),
  ]);

  return { items, pagination: paginationMeta({ page, limit, total }) };
}

export async function getSaleById(id) {
  const sale = await Sale.findById(id);
  if (!sale) throw ApiError.notFound('Sale not found');
  return populateSale(sale);
}

export async function createSale(body) {
  await ensureCustomer(body.customer);
  const items = prepareItems(body.items);
  await ensureProducts(items);
  const totals = calculateTotals(items);

  const sale = await Sale.create({
    saleNumber: makeSaleNumber(),
    customer: body.customer,
    items,
    ...totals,
    notes: body.notes ?? '',
  });
  return populateSale(sale);
}

export async function updateSale(id, body) {
  const sale = await Sale.findById(id);
  if (!sale) throw ApiError.notFound('Sale not found');
  if (sale.status !== 'draft') throw ApiError.conflict('Only draft sales can be edited');

  if (body.customer !== undefined) {
    await ensureCustomer(body.customer);
    sale.customer = body.customer;
  }
  if (body.items !== undefined) {
    const items = prepareItems(body.items);
    await ensureProducts(items);
    sale.items = items;
    Object.assign(sale, calculateTotals(items));
  }
  if (body.notes !== undefined) sale.notes = body.notes;

  await sale.save();
  return populateSale(sale);
}

/** Deducts a confirmed sale's items, then records that the deduction landed. */
async function applySaleDeduction(sale) {
  try {
    await applyStockChanges(
      sale.items.map((item) => ({
        productId: item.product,
        delta: -item.quantity,
        type: 'sale',
        referenceType: 'Sale',
        referenceId: sale._id,
        reason: `Confirmed ${sale.saleNumber}`,
      })),
    );
  } catch (error) {
    // Put the sale back so the customer can retry or edit it. If this revert
    // itself fails, stockApplied is still false, so a later cancel will not
    // restore units that were never deducted.
    await Sale.updateOne(
      { _id: sale._id, status: 'confirmed', stockApplied: false },
      { $set: { status: 'draft', confirmedAt: null } },
    );
    throw error;
  }

  // Record completion, but only while the sale is still 'confirmed'. If it was
  // cancelled while we were deducting, the cancel could not restore (the flag
  // was still false), so put the units back here instead of leaving them
  // deducted against a cancelled sale.
  const completed = await Sale.updateOne(
    { _id: sale._id, status: 'confirmed' },
    { $set: { stockApplied: true } },
  );

  if (completed.matchedCount === 0) {
    await applyStockChanges(
      sale.items.map((item) => ({
        productId: item.product,
        delta: item.quantity,
        type: 'adjustment',
        referenceType: 'Sale',
        referenceId: sale._id,
        reason: `Reversed ${sale.saleNumber}: cancelled during confirmation`,
      })),
    );
    throw ApiError.conflict('Sale was cancelled while being confirmed; reload and try again');
  }
}

export async function confirmSale(id) {
  const sale = await Sale.findOneAndUpdate(
    { _id: id, status: 'draft' },
    { $set: { status: 'confirmed', confirmedAt: new Date() } },
    { returnDocument: 'after' },
  );

  if (!sale) {
    const existing = await Sale.findById(id).select('status stockApplied items saleNumber');
    if (!existing) throw ApiError.notFound('Sale not found');
    if (existing.status === 'cancelled') throw ApiError.conflict('Cannot confirm a cancelled sale');

    // Deliberately NOT auto-completing a `confirmed` sale whose stockApplied
    // is false: that state cannot be told apart from "another request is
    // deducting right now", and retrying over an in-flight deduction would
    // deduct twice. Such a sale can still be cancelled safely — cancel sees
    // stockApplied false and restores nothing, which is correct.
    throw ApiError.conflict('Sale already confirmed');
  }

  await applySaleDeduction(sale);
  return populateSale(await Sale.findById(sale._id));
}

export async function cancelSale(id) {
  // Cancel and consume the stockApplied flag in ONE conditional update. Only
  // the caller whose filter matches gets to restore, so concurrent cancels
  // cannot both put the units back, and a sale whose deduction never landed
  // is cancelled without restoring anything.
  const needsRestore = await Sale.findOneAndUpdate(
    { _id: id, status: 'confirmed', stockApplied: true },
    { $set: { status: 'cancelled', stockApplied: false } },
    { returnDocument: 'after' },
  );

  if (needsRestore) {
    try {
      await applyStockChanges(
        needsRestore.items.map((item) => ({
          productId: item.product,
          delta: item.quantity,
          type: 'adjustment',
          referenceType: 'Sale',
          referenceId: needsRestore._id,
          reason: `Cancelled ${needsRestore.saleNumber}`,
        })),
      );
    } catch (error) {
      await Sale.updateOne(
        { _id: needsRestore._id, status: 'cancelled' },
        { $set: { status: 'confirmed', stockApplied: true } },
      );
      throw error;
    }
    return populateSale(await Sale.findById(id));
  }

  // Nothing to restore: either a draft, or a confirmed sale whose deduction
  // never landed.
  const cancelled = await Sale.findOneAndUpdate(
    { _id: id, status: { $in: ['draft', 'confirmed'] }, stockApplied: false },
    { $set: { status: 'cancelled' } },
    { returnDocument: 'after' },
  );
  if (cancelled) return populateSale(cancelled);

  const existing = await Sale.findById(id).select('status');
  if (!existing) throw ApiError.notFound('Sale not found');
  if (existing.status === 'cancelled') throw ApiError.conflict('Sale already cancelled');
  throw ApiError.conflict('Sale status changed; reload and try again');
}

export default {
  listSales,
  getSaleById,
  createSale,
  updateSale,
  confirmSale,
  cancelSale,
};
