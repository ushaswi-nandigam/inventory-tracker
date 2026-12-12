import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';

import { createApp } from '../app.js';
import { Notification } from '../models/Notification.js';
import { Product } from '../models/Product.js';
import { Purchase } from '../models/Purchase.js';
import { StockMovement } from '../models/StockMovement.js';
import { Supplier } from '../models/Supplier.js';
import { applyStockChange } from '../services/stock.service.js';
import { clearTestDB, connectTestDB, disconnectTestDB } from './helpers/db.js';

const app = createApp();
const DAY_MS = 24 * 60 * 60 * 1000;

const productDefaults = {
  category: 'Test',
  unit: 'pcs',
  purchasePrice: 3,
  sellingPrice: 5,
};

beforeAll(async () => {
  await connectTestDB();
  await Promise.all([
    Product.syncIndexes(),
    Purchase.syncIndexes(),
    Supplier.syncIndexes(),
    StockMovement.syncIndexes(),
    Notification.syncIndexes(),
  ]);
});

afterAll(async () => {
  await disconnectTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

async function makeProduct(sku, overrides = {}) {
  return Product.create({
    ...productDefaults,
    name: sku,
    sku,
    ...overrides,
  });
}

describe('GET /api/stock-movements', () => {
  it('filters by product, movement type and date range and populates product details', async () => {
    const first = await makeProduct('MOVEMENT-1');
    const second = await makeProduct('MOVEMENT-2');
    await applyStockChange({ productId: first._id, delta: 5, type: 'purchase' });
    await applyStockChange({ productId: first._id, delta: -2, type: 'sale' });
    await applyStockChange({ productId: second._id, delta: 3, type: 'adjustment' });

    const filtered = await request(app).get(
      `/api/stock-movements?product=${first._id}&type=sale&from=${encodeURIComponent(
        new Date(Date.now() - DAY_MS).toISOString(),
      )}&to=${encodeURIComponent(new Date(Date.now() + DAY_MS).toISOString())}`,
    );

    expect(filtered.status).toBe(200);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0]).toMatchObject({
      type: 'sale',
      quantity: -2,
      product: { _id: String(first._id), name: first.name, sku: first.sku },
    });
    expect(filtered.body.pagination.total).toBe(1);
  });

  it('applies manual adjustments through the guarded stock service', async () => {
    const product = await makeProduct('ADJUSTMENT-1', { currentStock: 2 });
    const increased = await request(app)
      .post('/api/stock-movements/adjustment')
      .send({ product: String(product._id), quantity: 3, reason: 'Count correction' });

    expect(increased.status).toBe(200);
    expect(increased.body.data.product.currentStock).toBe(5);
    expect(increased.body.data.movement).toMatchObject({
      type: 'adjustment',
      quantity: 3,
      previousStock: 2,
      newStock: 5,
      reason: 'Count correction',
    });

    const refused = await request(app)
      .post('/api/stock-movements/adjustment')
      .send({ product: String(product._id), quantity: -6 });
    expect(refused.status).toBe(409);
    expect((await Product.findById(product._id)).currentStock).toBe(5);
    expect(await StockMovement.countDocuments({ product: product._id })).toBe(1);
  });
});

describe('notification boundaries and acknowledgements', () => {
  it('fires each alert type at its boundary but not before it', async () => {
    await makeProduct('OUT', { currentStock: 0, reorderLevel: 5 });
    await makeProduct('LOW', { currentStock: 2, reorderLevel: 2 });
    await makeProduct('HEALTHY', { currentStock: 3, reorderLevel: 2 });
    await makeProduct('EXPIRING', {
      currentStock: 5,
      reorderLevel: 1,
      expiryDate: new Date(Date.now() + 30 * DAY_MS - 60_000),
    });
    await makeProduct('NOT-EXPIRING', {
      currentStock: 5,
      reorderLevel: 1,
      expiryDate: new Date(Date.now() + 31 * DAY_MS),
    });

    const supplier = await Supplier.create({ name: 'Alert Supplier', code: 'ALERT-SUPPLIER' });
    const oldPurchase = await Purchase.create({
      purchaseNumber: 'PUR-OLD',
      supplier: supplier._id,
      items: [{ product: (await Product.findOne({ sku: 'LOW' }))._id, quantity: 1, unitPrice: 2 }],
      subtotal: 2,
      total: 2,
      status: 'ordered',
    });
    const recentPurchase = await Purchase.create({
      purchaseNumber: 'PUR-RECENT',
      supplier: supplier._id,
      items: [{ product: (await Product.findOne({ sku: 'LOW' }))._id, quantity: 1, unitPrice: 2 }],
      subtotal: 2,
      total: 2,
      status: 'ordered',
    });
    await Purchase.collection.updateOne(
      { _id: oldPurchase._id },
      { $set: { createdAt: new Date(Date.now() - 8 * DAY_MS) } },
    );

    const response = await request(app).get('/api/notifications');

    expect(response.status).toBe(200);
    expect(response.body.data.map((alert) => alert.type).sort()).toEqual([
      'expiring',
      'low_stock',
      'out_of_stock',
      'overdue_purchase',
    ]);
    expect(response.body.data.some((alert) => alert.alertKey.includes(recentPurchase.id))).toBe(
      false,
    );
    expect(response.body.count).toBe(4);
    expect(oldPurchase).toBeTruthy();
  });

  it('acknowledging one alert hides only that alert and updates the count', async () => {
    await makeProduct('OUT-ACK', { currentStock: 0, reorderLevel: 2 });
    await makeProduct('LOW-ACK', { currentStock: 1, reorderLevel: 1 });
    const before = await request(app).get('/api/notifications');
    const alert = before.body.data.find((item) => item.type === 'out_of_stock');

    const acknowledged = await request(app).patch(
      `/api/notifications/${alert.alertKey}/acknowledge`,
    );

    expect(acknowledged.status).toBe(200);
    const after = await request(app).get('/api/notifications');
    expect(after.body.data).toHaveLength(1);
    expect(after.body.data[0].type).toBe('low_stock');
    const count = await request(app).get('/api/notifications/count');
    expect(count.body.data.count).toBe(1);
  });
});

describe('acknowledgements expire when the condition changes', () => {
  it('raises the low-stock alert again after the product is restocked and falls again', async () => {
    const product = await Product.create({
      name: 'Ack Widget',
      sku: 'ACK-1',
      category: 'Widgets',
      purchasePrice: 2,
      sellingPrice: 4,
      currentStock: 3,
      reorderLevel: 5,
    });

    // Seen and dismissed at stock 3.
    const before = await request(app).get('/api/notifications');
    const alert = before.body.data.find((a) => a.alertKey === `low-stock-${product._id}`);
    expect(alert).toBeTruthy();
    await request(app).patch(`/api/notifications/${alert.alertKey}/acknowledge`);

    const silenced = await request(app).get('/api/notifications');
    expect(silenced.body.data.some((a) => a.alertKey === alert.alertKey)).toBe(false);

    // Restocked well above the reorder level, then sold back down below it.
    await applyStockChange({ productId: product._id, delta: 100, type: 'adjustment' });
    await applyStockChange({ productId: product._id, delta: -101, type: 'adjustment' });
    expect((await Product.findById(product._id)).currentStock).toBe(2);

    // The alert must come back: this is a new situation, not the dismissed one.
    const after = await request(app).get('/api/notifications');
    expect(after.body.data.some((a) => a.alertKey === alert.alertKey)).toBe(true);
  });
});
