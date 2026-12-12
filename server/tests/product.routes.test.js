import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';

import { connectTestDB, clearTestDB, disconnectTestDB } from './helpers/db.js';
import { createApp } from '../app.js';
import { Product } from '../models/Product.js';
import { StockMovement } from '../models/StockMovement.js';

const app = createApp();

const validProduct = {
  name: 'Blue Widget',
  sku: 'widget-001',
  category: 'Widgets',
  unit: 'pcs',
  purchasePrice: 10,
  sellingPrice: 15,
  reorderLevel: 5,
};

beforeAll(async () => {
  await connectTestDB();
  await Product.syncIndexes();
});

afterAll(async () => {
  await disconnectTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

describe('POST /api/products', () => {
  it('creates a product, uppercasing the SKU and defaulting stock to zero', async () => {
    const res = await request(app).post('/api/products').send(validProduct);

    expect(res.status).toBe(201);
    expect(res.body.data.sku).toBe('WIDGET-001');
    expect(res.body.data.currentStock).toBe(0);
    expect(res.body.data.isActive).toBe(true);
  });

  it('rejects a duplicate SKU with 409', async () => {
    await request(app).post('/api/products').send(validProduct);
    const res = await request(app).post('/api/products').send(validProduct);

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/already exists/i);
  });

  it('rejects a missing name and a negative price with 422', async () => {
    const res = await request(app)
      .post('/api/products')
      .send({ ...validProduct, name: '', purchasePrice: -1 });

    expect(res.status).toBe(422);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toContain('name');
    expect(fields).toContain('purchasePrice');
  });

  it('ignores a client-supplied currentStock instead of trusting it', async () => {
    const res = await request(app)
      .post('/api/products')
      .send({ ...validProduct, currentStock: 999 });

    expect(res.status).toBe(201);
    expect(res.body.data.currentStock).toBe(0);
  });
});

describe('GET /api/products', () => {
  beforeEach(async () => {
    await Product.create([
      { ...validProduct, sku: 'WID-1', name: 'Blue Widget', category: 'Widgets' },
      { ...validProduct, sku: 'WID-2', name: 'Red Widget', category: 'Widgets' },
      { ...validProduct, sku: 'GAD-1', name: 'Green Gadget', category: 'Gadgets' },
    ]);
  });

  it('paginates', async () => {
    const res = await request(app).get('/api/products?page=1&limit=2');

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.pagination).toMatchObject({ page: 1, limit: 2, total: 3, pages: 2 });
  });

  it('searches by name', async () => {
    const res = await request(app).get('/api/products?search=Green');

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].sku).toBe('GAD-1');
  });

  it('searches by partial SKU', async () => {
    const res = await request(app).get('/api/products?search=WID');

    expect(res.body.data).toHaveLength(2);
  });

  it('filters by category', async () => {
    const res = await request(app).get('/api/products?category=Gadgets');

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe('Green Gadget');
  });
});

describe('GET /api/products/low-stock', () => {
  it('includes stock equal to the reorder level, and excludes stock above it', async () => {
    await Product.create([
      { ...validProduct, sku: 'BELOW', currentStock: 2, reorderLevel: 5 },
      { ...validProduct, sku: 'EQUAL', currentStock: 5, reorderLevel: 5 },
      { ...validProduct, sku: 'ABOVE', currentStock: 6, reorderLevel: 5 },
    ]);

    const res = await request(app).get('/api/products/low-stock');

    expect(res.status).toBe(200);
    const skus = res.body.data.map((p) => p.sku);
    expect(skus).toContain('BELOW');
    expect(skus).toContain('EQUAL');
    expect(skus).not.toContain('ABOVE');
    expect(res.body.count).toBe(2);
  });

  it('is not mistaken for a product id', async () => {
    const res = await request(app).get('/api/products/low-stock');
    expect(res.status).toBe(200);
  });

  it('excludes deactivated products', async () => {
    await Product.create({
      ...validProduct,
      sku: 'GONE',
      currentStock: 0,
      reorderLevel: 5,
      isActive: false,
    });

    const res = await request(app).get('/api/products/low-stock');
    expect(res.body.data).toHaveLength(0);
  });
});

describe('PUT /api/products/:id', () => {
  it('updates editable fields', async () => {
    const product = await Product.create(validProduct);

    const res = await request(app)
      .put(`/api/products/${product._id}`)
      .send({ name: 'Renamed Widget', sellingPrice: 22 });

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Renamed Widget');
    expect(res.body.data.sellingPrice).toBe(22);
  });

  it('cannot change currentStock — that is the stock service"s job alone', async () => {
    const product = await Product.create({ ...validProduct, currentStock: 10 });

    const res = await request(app)
      .put(`/api/products/${product._id}`)
      .send({ currentStock: 500 });

    expect(res.status).toBe(200);
    expect(res.body.data.currentStock).toBe(10);
    expect((await Product.findById(product._id)).currentStock).toBe(10);
  });

  it('returns 400 for a malformed id', async () => {
    const res = await request(app).put('/api/products/not-an-id').send({ name: 'x' });
    expect(res.status).toBe(400);
  });

  it('returns 404 for an id that does not exist', async () => {
    const res = await request(app)
      .put(`/api/products/${new mongoose.Types.ObjectId()}`)
      .send({ name: 'x' });
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/products/:id', () => {
  it('deletes a product with no transaction history', async () => {
    const product = await Product.create(validProduct);

    const res = await request(app).delete(`/api/products/${product._id}`);

    expect(res.status).toBe(200);
    expect(await Product.countDocuments()).toBe(0);
  });

  it('refuses to delete a product referenced by a sale, and keeps it', async () => {
    const product = await Product.create(validProduct);

    // Register a minimal Sale model to stand in for Phase 6. The service looks
    // models up on the mongoose registry, so this is exactly what it will see.
    const Sale =
      mongoose.models.Sale ??
      mongoose.model(
        'Sale',
        new mongoose.Schema({
          items: [{ product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' } }],
        }),
      );
    await Sale.create({ items: [{ product: product._id }] });

    const res = await request(app).delete(`/api/products/${product._id}`);

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/Deactivate it instead/i);
    expect(await Product.countDocuments()).toBe(1);

    await Sale.deleteMany({});
  });
});

describe('POST /api/products/:id/adjust-stock', () => {
  it('raises stock and writes an audited movement', async () => {
    const product = await Product.create({ ...validProduct, currentStock: 4 });

    const res = await request(app)
      .post(`/api/products/${product._id}/adjust-stock`)
      .send({ quantity: 6, reason: 'Stock count correction' });

    expect(res.status).toBe(200);
    expect(res.body.data.product.currentStock).toBe(10);
    expect(res.body.data.movement).toMatchObject({
      type: 'adjustment',
      quantity: 6,
      previousStock: 4,
      newStock: 10,
      reason: 'Stock count correction',
    });
  });

  it('refuses an adjustment that would go below zero and changes nothing', async () => {
    const product = await Product.create({ ...validProduct, currentStock: 3 });

    const res = await request(app)
      .post(`/api/products/${product._id}/adjust-stock`)
      .send({ quantity: -4 });

    expect(res.status).toBe(409);
    expect((await Product.findById(product._id)).currentStock).toBe(3);
    expect(await StockMovement.countDocuments()).toBe(0);
  });

  it('rejects a zero adjustment with 422', async () => {
    const product = await Product.create(validProduct);

    const res = await request(app)
      .post(`/api/products/${product._id}/adjust-stock`)
      .send({ quantity: 0 });

    expect(res.status).toBe(422);
  });
});
