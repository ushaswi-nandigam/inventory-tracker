import { Product } from '../models/Product.js';
import { StockMovement } from '../models/StockMovement.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * The ONLY path that changes Product.currentStock. Purchases, sales and manual
 * adjustments all come through here, which is what keeps the quantity and the
 * audit trail in agreement.
 *
 * The guard is in the update filter, not in a prior read: for a removal the
 * filter requires `currentStock >= |delta|`, so two concurrent requests cannot
 * both pass a check and then both deduct. A filter that matches nothing means
 * the change was refused, and the reason is worked out afterwards.
 *
 * @param {object}  args
 * @param {string}  args.productId
 * @param {number}  args.delta          signed: positive adds, negative removes
 * @param {string}  args.type           'purchase' | 'sale' | 'adjustment'
 * @param {string} [args.referenceType] 'Purchase' | 'Sale' | 'Manual'
 * @param {string} [args.referenceId]
 * @param {string} [args.reason]
 * @returns {Promise<{product: object, movement: object}>}
 */
export async function applyStockChange({
  productId,
  delta,
  type,
  referenceType = 'Manual',
  referenceId = null,
  reason = '',
}) {
  if (!Number.isFinite(delta) || delta === 0) {
    throw ApiError.badRequest('Stock change must be a non-zero number');
  }

  const filter = { _id: productId };
  if (delta < 0) {
    filter.currentStock = { $gte: -delta };
  }

  const product = await Product.findOneAndUpdate(
    filter,
    { $inc: { currentStock: delta } },
    { returnDocument: 'after' },
  );

  if (!product) {
    // Either the product does not exist, or there was not enough stock.
    // Distinguish the two so the caller gets an actionable message.
    const existing = await Product.findById(productId).select('name sku currentStock');

    if (!existing) {
      throw ApiError.notFound('Product not found');
    }

    throw ApiError.conflict(
      `Insufficient stock for ${existing.sku}: ${existing.currentStock} available, ${-delta} requested`,
      [{ product: String(existing._id), available: existing.currentStock, requested: -delta }],
    );
  }

  const previousStock = product.currentStock - delta;

  const movement = await StockMovement.create({
    product: product._id,
    type,
    quantity: delta,
    previousStock,
    newStock: product.currentStock,
    referenceType,
    referenceId,
    reason,
  });

  return { product, movement };
}

/**
 * Applies several stock changes for one transaction. Each is guarded
 * individually; if a later one is refused, the ones already applied are
 * reversed before the error propagates, so a partially-applied order cannot be
 * left behind. The reversals are written as movements too — the trail stays
 * append-only and shows what happened.
 */
export async function applyStockChanges(changes) {
  const applied = [];

  try {
    for (const change of changes) {
      // Sequential on purpose: a rollback needs to know exactly what landed.
      // eslint-disable-next-line no-await-in-loop
      const result = await applyStockChange(change);
      applied.push({ ...change, movementId: result.movement._id });
    }
    return applied;
  } catch (err) {
    for (const change of applied.reverse()) {
      // eslint-disable-next-line no-await-in-loop
      await applyStockChange({
        productId: change.productId,
        delta: -change.delta,
        type: 'adjustment',
        referenceType: change.referenceType ?? 'Manual',
        referenceId: change.referenceId ?? null,
        reason: `Rolled back: ${err.message}`,
      });
    }
    throw err;
  }
}

export default { applyStockChange, applyStockChanges };
