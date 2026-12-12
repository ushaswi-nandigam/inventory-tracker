import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { connectTestDB, clearTestDB, disconnectTestDB } from './helpers/db.js';
import { Product } from '../models/Product.js';
import { StockMovement } from '../models/StockMovement.js';
import { applyStockChange, applyStockChanges } from '../services/stock.service.js';

beforeAll(async () => {
  await connectTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

async function makeProduct(overrides = {}) {
  return Product.create({
    name: 'Test Widget',
    sku: 'TW-001',
    category: 'Widgets',
    unit: 'pcs',
    purchasePrice: 10,
    sellingPrice: 15,
    currentStock: 20,
    reorderLevel: 5,
    ...overrides,
  });
}

describe('applyStockChange', () => {
  it('adds stock and records previous and new values', async () => {
    const product = await makeProduct({ currentStock: 20 });

    const { product: updated, movement } = await applyStockChange({
      productId: product._id,
      delta: 30,
      type: 'purchase',
      referenceType: 'Manual',
    });

    expect(updated.currentStock).toBe(50);
    expect(movement.previousStock).toBe(20);
    expect(movement.newStock).toBe(50);
    expect(movement.quantity).toBe(30);
    expect(movement.type).toBe('purchase');
  });

  it('removes stock when there is enough', async () => {
    const product = await makeProduct({ currentStock: 20 });

    const { product: updated, movement } = await applyStockChange({
      productId: product._id,
      delta: -8,
      type: 'sale',
    });

    expect(updated.currentStock).toBe(12);
    expect(movement.previousStock).toBe(20);
    expect(movement.newStock).toBe(12);
  });

  it('refuses to drive stock negative and leaves it untouched', async () => {
    const product = await makeProduct({ currentStock: 5 });

    await expect(
      applyStockChange({ productId: product._id, delta: -6, type: 'sale' }),
    ).rejects.toMatchObject({ status: 409 });

    const after = await Product.findById(product._id);
    expect(after.currentStock).toBe(5);
    expect(await StockMovement.countDocuments()).toBe(0);
  });

  it('allows a removal that takes stock to exactly zero', async () => {
    const product = await makeProduct({ currentStock: 5 });

    const { product: updated } = await applyStockChange({
      productId: product._id,
      delta: -5,
      type: 'sale',
    });

    expect(updated.currentStock).toBe(0);
  });

  it('rejects a zero change rather than writing an empty movement', async () => {
    const product = await makeProduct();

    await expect(
      applyStockChange({ productId: product._id, delta: 0, type: 'adjustment' }),
    ).rejects.toMatchObject({ status: 400 });

    expect(await StockMovement.countDocuments()).toBe(0);
  });

  it('reports a missing product as 404, not as insufficient stock', async () => {
    const product = await makeProduct();
    await Product.deleteOne({ _id: product._id });

    await expect(
      applyStockChange({ productId: product._id, delta: -1, type: 'sale' }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('deducts only once when two removals race for the same last unit', async () => {
    const product = await makeProduct({ currentStock: 1 });

    const results = await Promise.allSettled([
      applyStockChange({ productId: product._id, delta: -1, type: 'sale' }),
      applyStockChange({ productId: product._id, delta: -1, type: 'sale' }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason.status).toBe(409);

    const after = await Product.findById(product._id);
    expect(after.currentStock).toBe(0);
    expect(await StockMovement.countDocuments()).toBe(1);
  });
});

describe('applyStockChanges', () => {
  it('applies every change when all of them fit', async () => {
    const a = await makeProduct({ sku: 'A-1', currentStock: 10 });
    const b = await makeProduct({ sku: 'B-1', currentStock: 10 });

    await applyStockChanges([
      { productId: a._id, delta: -3, type: 'sale' },
      { productId: b._id, delta: -4, type: 'sale' },
    ]);

    expect((await Product.findById(a._id)).currentStock).toBe(7);
    expect((await Product.findById(b._id)).currentStock).toBe(6);
  });

  it('rolls back earlier changes when a later one is refused', async () => {
    const a = await makeProduct({ sku: 'A-1', currentStock: 10 });
    const b = await makeProduct({ sku: 'B-1', currentStock: 2 });

    await expect(
      applyStockChanges([
        { productId: a._id, delta: -5, type: 'sale' },
        { productId: b._id, delta: -5, type: 'sale' },
      ]),
    ).rejects.toMatchObject({ status: 409 });

    // a is back to where it started, and the reversal is in the trail rather
    // than erased from it.
    expect((await Product.findById(a._id)).currentStock).toBe(10);
    expect((await Product.findById(b._id)).currentStock).toBe(2);

    const movements = await StockMovement.find({ product: a._id }).sort({ createdAt: 1 });
    expect(movements).toHaveLength(2);
    expect(movements[0].quantity).toBe(-5);
    expect(movements[1].quantity).toBe(5);
    expect(movements[1].reason).toContain('Rolled back');
  });
});
