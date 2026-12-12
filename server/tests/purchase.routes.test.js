import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';

import { createApp } from '../app.js';
import { Product } from '../models/Product.js';
import { Purchase } from '../models/Purchase.js';
import { StockMovement } from '../models/StockMovement.js';
import { Supplier } from '../models/Supplier.js';
import { clearTestDB, connectTestDB, disconnectTestDB } from './helpers/db.js';

const app = createApp();

const validProduct = {
  name: 'Blue Widget',
  sku: 'PUR-WIDGET',
  category: 'Widgets',
  unit: 'pcs',
  purchasePrice: 3,
  sellingPrice: 5,
};

const validSupplier = { name: 'Northwind Supply', code: 'PUR-NORTHWIND' };

beforeAll(async () => {
  await connectTestDB();
  await Promise.all([Product.syncIndexes(), Supplier.syncIndexes(), Purchase.syncIndexes()]);
});

afterAll(async () => {
  await disconnectTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

async function createParties(stock = 0) {
  const [supplier, product] = await Promise.all([
    Supplier.create(validSupplier),
    Product.create({ ...validProduct, currentStock: stock }),
  ]);
  return { supplier, product };
}

async function createPurchase({ supplier, product, quantity = 4, unitPrice = 7 }) {
  const response = await request(app)
    .post('/api/purchases')
    .send({
      supplier: String(supplier._id),
      items: [{ product: String(product._id), quantity, unitPrice }],
      subtotal: 1,
      total: 1,
      status: 'received',
    });

  expect(response.status).toBe(201);
  return response.body.data;
}

describe('POST /api/purchases', () => {
  it('computes totals from item quantities and prices, ignoring submitted totals and status', async () => {
    const { supplier, product } = await createParties();

    const purchase = await createPurchase({ supplier, product, quantity: 4, unitPrice: 7 });

    expect(purchase.total).toBe(28);
    expect(purchase.subtotal).toBe(28);
    expect(purchase.status).toBe('draft');
    expect(purchase.purchaseNumber).toMatch(/^PUR-/);
  });
});

describe('purchase receiving', () => {
  it('adds the ordered quantities and records one movement per line item', async () => {
    const { supplier, product } = await createParties();
    const secondProduct = await Product.create({ ...validProduct, sku: 'PUR-WIDGET-2' });
    const purchase = await createPurchase({ supplier, product, quantity: 4, unitPrice: 7 });
    const updated = await request(app)
      .put(`/api/purchases/${purchase._id}`)
      .send({
        items: [
          { product: String(product._id), quantity: 4, unitPrice: 7 },
          { product: String(secondProduct._id), quantity: 2, unitPrice: 3 },
        ],
      });
    expect(updated.status).toBe(200);
    await request(app).post(`/api/purchases/${purchase._id}/order`).expect(200);

    const received = await request(app).post(`/api/purchases/${purchase._id}/receive`);

    expect(received.status).toBe(200);
    expect(received.body.data.status).toBe('received');
    expect(received.body.data.receivedAt).toBeTruthy();
    expect((await Product.findById(product._id)).currentStock).toBe(4);
    expect((await Product.findById(secondProduct._id)).currentStock).toBe(2);
    const movements = await StockMovement.find({ referenceId: purchase._id });
    expect(movements).toHaveLength(2);
    expect(movements.map((item) => item.quantity).sort()).toEqual([2, 4]);
    expect(movements.every((item) => item.type === 'purchase')).toBe(true);
  });

  it('receives a purchase at most once, even when requests race', async () => {
    const { supplier, product } = await createParties(1);
    const purchase = await createPurchase({ supplier, product, quantity: 5 });
    await request(app).post(`/api/purchases/${purchase._id}/order`).expect(200);

    const responses = await Promise.all([
      request(app).post(`/api/purchases/${purchase._id}/receive`),
      request(app).post(`/api/purchases/${purchase._id}/receive`),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(responses.find((response) => response.status === 409).body.message).toMatch(
      /already received/i,
    );
    expect((await Product.findById(product._id)).currentStock).toBe(6);
    expect(await StockMovement.countDocuments({ referenceId: purchase._id })).toBe(1);
  });

  it('cancelling an unreceived purchase leaves stock and movements unchanged', async () => {
    const { supplier, product } = await createParties(3);
    const purchase = await createPurchase({ supplier, product });
    await request(app).post(`/api/purchases/${purchase._id}/order`).expect(200);

    const cancelled = await request(app).post(`/api/purchases/${purchase._id}/cancel`);

    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.status).toBe('cancelled');
    expect((await Product.findById(product._id)).currentStock).toBe(3);
    expect(await StockMovement.countDocuments({ referenceId: purchase._id })).toBe(0);
  });

  it('refuses to receive a cancelled purchase', async () => {
    const { supplier, product } = await createParties();
    const purchase = await createPurchase({ supplier, product });
    await request(app).post(`/api/purchases/${purchase._id}/cancel`).expect(200);

    const response = await request(app).post(`/api/purchases/${purchase._id}/receive`);

    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/cancelled/i);
    expect((await Product.findById(product._id)).currentStock).toBe(0);
    expect(await StockMovement.countDocuments()).toBe(0);
  });

  it('returns 404 for a malformed purchase id as a bad request', async () => {
    const response = await request(app).post('/api/purchases/not-an-id/receive');
    expect(response.status).toBe(400);
  });
});

describe('stranded received purchases (stock increase never landed)', () => {
  it('refuses to re-receive rather than risk adding stock twice', async () => {
    const { supplier, product } = await createParties();
    const purchase = await createPurchase({ supplier, product, quantity: 5 });
    await request(app).post(`/api/purchases/${purchase._id}/order`);

    // Crash between "mark received" and "add stock".
    await Purchase.updateOne(
      { _id: purchase._id },
      { $set: { status: 'received', receivedAt: new Date(), stockApplied: false } },
    );

    const res = await request(app).post(`/api/purchases/${purchase._id}/receive`);

    // This state cannot be told apart from an in-flight receive, so retrying
    // must not add stock. The goods are booked in by an audited adjustment.
    expect(res.status).toBe(409);
    expect((await Product.findById(product._id)).currentStock).toBe(0);
  });

  it('explains the remedy when a received purchase never applied its stock', async () => {
    const { supplier, product } = await createParties();
    const purchase = await createPurchase({ supplier, product, quantity: 5 });
    await Purchase.updateOne(
      { _id: purchase._id },
      { $set: { status: 'received', receivedAt: new Date(), stockApplied: false } },
    );

    const res = await request(app).post(`/api/purchases/${purchase._id}/cancel`);

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/stock was never added/i);
  });

  it('still refuses a genuine second receive, adding stock only once', async () => {
    const { supplier, product } = await createParties();
    const purchase = await createPurchase({ supplier, product, quantity: 5 });
    await request(app).post(`/api/purchases/${purchase._id}/order`);

    const first = await request(app).post(`/api/purchases/${purchase._id}/receive`);
    const second = await request(app).post(`/api/purchases/${purchase._id}/receive`);

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect((await Product.findById(product._id)).currentStock).toBe(5);
  });
});
