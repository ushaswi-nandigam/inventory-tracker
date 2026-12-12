import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';

import { createApp } from '../app.js';
import { Customer } from '../models/Customer.js';
import { Product } from '../models/Product.js';
import { Sale } from '../models/Sale.js';
import { StockMovement } from '../models/StockMovement.js';
import { clearTestDB, connectTestDB, disconnectTestDB } from './helpers/db.js';

const app = createApp();

const validProduct = {
  name: 'Blue Widget',
  sku: 'SALE-WIDGET',
  category: 'Widgets',
  unit: 'pcs',
  purchasePrice: 3,
  sellingPrice: 5,
};

const validCustomer = { name: 'Contoso Market', code: 'SALE-CONTOSO' };

beforeAll(async () => {
  await connectTestDB();
  await Promise.all([Product.syncIndexes(), Customer.syncIndexes(), Sale.syncIndexes()]);
});

afterAll(async () => {
  await disconnectTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

async function createParties(stock = 10) {
  const [customer, product] = await Promise.all([
    Customer.create(validCustomer),
    Product.create({ ...validProduct, currentStock: stock }),
  ]);
  return { customer, product };
}

async function createSale({ customer, product, quantity = 4, unitPrice = 12 }) {
  const response = await request(app)
    .post('/api/sales')
    .send({
      customer: String(customer._id),
      items: [{ product: String(product._id), quantity, unitPrice }],
      subtotal: 1,
      total: 1,
      status: 'confirmed',
    });

  expect(response.status).toBe(201);
  return response.body.data;
}

describe('sales stock lifecycle', () => {
  it('computes totals from line items and leaves a new sale in draft', async () => {
    const { customer, product } = await createParties();

    const sale = await createSale({ customer, product, quantity: 3, unitPrice: 12 });

    expect(sale.subtotal).toBe(36);
    expect(sale.total).toBe(36);
    expect(sale.status).toBe('draft');
    expect(sale.saleNumber).toMatch(/^SALE-/);
  });

  it('confirmation removes exactly the sold quantity and writes a movement', async () => {
    const { customer, product } = await createParties(10);
    const sale = await createSale({ customer, product, quantity: 4 });

    const confirmed = await request(app).post(`/api/sales/${sale._id}/confirm`);

    expect(confirmed.status).toBe(200);
    expect(confirmed.body.data.status).toBe('confirmed');
    expect(confirmed.body.data.confirmedAt).toBeTruthy();
    expect((await Product.findById(product._id)).currentStock).toBe(6);
    expect(await StockMovement.countDocuments({ referenceId: sale._id, type: 'sale' })).toBe(1);
  });

  it('rejects overselling and leaves stock and sale status unchanged', async () => {
    const { customer, product } = await createParties(2);
    const sale = await createSale({ customer, product, quantity: 3 });

    const response = await request(app).post(`/api/sales/${sale._id}/confirm`);

    expect(response.status).toBe(409);
    expect((await Product.findById(product._id)).currentStock).toBe(2);
    expect((await Sale.findById(sale._id)).status).toBe('draft');
    expect(await StockMovement.countDocuments({ referenceId: sale._id })).toBe(0);
  });

  it('confirms at most once when requests race', async () => {
    const { customer, product } = await createParties(5);
    const sale = await createSale({ customer, product, quantity: 4 });

    const responses = await Promise.all([
      request(app).post(`/api/sales/${sale._id}/confirm`),
      request(app).post(`/api/sales/${sale._id}/confirm`),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect((await Product.findById(product._id)).currentStock).toBe(1);
    expect(await StockMovement.countDocuments({ referenceId: sale._id, type: 'sale' })).toBe(1);
  });

  it('cancelling a confirmed sale restores stock with a compensating movement', async () => {
    const { customer, product } = await createParties(8);
    const sale = await createSale({ customer, product, quantity: 3 });
    await request(app).post(`/api/sales/${sale._id}/confirm`).expect(200);

    const cancelled = await request(app).post(`/api/sales/${sale._id}/cancel`);

    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.status).toBe('cancelled');
    expect((await Product.findById(product._id)).currentStock).toBe(8);
    const movements = await StockMovement.find({ referenceId: sale._id }).sort({ createdAt: 1 });
    expect(movements).toHaveLength(2);
    expect(movements.map(({ type, quantity }) => ({ type, quantity }))).toEqual([
      { type: 'sale', quantity: -3 },
      { type: 'adjustment', quantity: 3 },
    ]);
  });

  it('cancelling an unconfirmed sale does not move stock', async () => {
    const { customer, product } = await createParties(4);
    const sale = await createSale({ customer, product });

    const response = await request(app).post(`/api/sales/${sale._id}/cancel`);

    expect(response.status).toBe(200);
    expect((await Product.findById(product._id)).currentStock).toBe(4);
    expect(await StockMovement.countDocuments({ referenceId: sale._id })).toBe(0);
  });
});

describe('stranded confirmed sales (stock deduction never landed)', () => {
  /**
   * Reproduces a crash between "mark confirmed" and "deduct stock": the status
   * says confirmed, but stockApplied is still false.
   */
  async function strandSale({ stock = 10, quantity = 3 } = {}) {
    const { customer, product } = await createParties(stock);
    const sale = await createSale({ customer, product, quantity });
    await Sale.updateOne(
      { _id: sale._id },
      { $set: { status: 'confirmed', confirmedAt: new Date(), stockApplied: false } },
    );
    return { product, sale };
  }

  it('cancelling does not restore stock that was never deducted', async () => {
    const { product, sale } = await strandSale({ stock: 10, quantity: 3 });

    const res = await request(app).post(`/api/sales/${sale._id}/cancel`);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('cancelled');

    // Stock must be untouched — not 13.
    expect((await Product.findById(product._id)).currentStock).toBe(10);
    expect(await StockMovement.countDocuments({ referenceId: sale._id })).toBe(0);
  });

  it('refuses to re-confirm rather than risk deducting twice', async () => {
    const { product, sale } = await strandSale({ stock: 10, quantity: 3 });

    const res = await request(app).post(`/api/sales/${sale._id}/confirm`);

    // A stranded sale is indistinguishable from one being deducted right now,
    // so re-confirming must not apply stock. Refusing is the safe answer.
    expect(res.status).toBe(409);
    expect((await Product.findById(product._id)).currentStock).toBe(10);
  });

  it('restores stock exactly once when two cancels race', async () => {
    const { customer, product } = await createParties(10);
    const sale = await createSale({ customer, product, quantity: 3 });
    await request(app).post(`/api/sales/${sale._id}/confirm`);
    expect((await Product.findById(product._id)).currentStock).toBe(7);

    const results = await Promise.allSettled([
      request(app).post(`/api/sales/${sale._id}/cancel`),
      request(app).post(`/api/sales/${sale._id}/cancel`),
    ]);

    const statuses = results
      .filter((r) => r.status === 'fulfilled')
      .map((r) => r.value.status)
      .sort();
    expect(statuses).toEqual([200, 409]);

    // Restored once: 7 + 3, not 7 + 3 + 3.
    expect((await Product.findById(product._id)).currentStock).toBe(10);
  });
});
