import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import request from 'supertest';

import { createApp } from '../app.js';
import { Customer } from '../models/Customer.js';
import { Purchase } from '../models/Purchase.js';
import { Sale } from '../models/Sale.js';
import { Supplier } from '../models/Supplier.js';
import { connectTestDB, clearTestDB, disconnectTestDB } from './helpers/db.js';

const app = createApp();

const validSupplier = {
  name: 'Northwind Supply',
  code: 'northwind',
  email: 'sales@northwind.test',
};

const validCustomer = {
  name: 'Contoso Market',
  code: 'contoso',
  email: 'buyer@contoso.test',
};

beforeAll(async () => {
  await connectTestDB();
  await Promise.all([Supplier.syncIndexes(), Customer.syncIndexes()]);
});

afterAll(async () => {
  await disconnectTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

describe('suppliers', () => {
  it('supports create, read, update and delete', async () => {
    const created = await request(app).post('/api/suppliers').send(validSupplier);
    expect(created.status).toBe(201);
    expect(created.body.data.code).toBe('NORTHWIND');

    const id = created.body.data._id;
    expect((await request(app).get(`/api/suppliers/${id}`)).status).toBe(200);

    const updated = await request(app)
      .put(`/api/suppliers/${id}`)
      .send({ name: 'Northwind Wholesale' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe('Northwind Wholesale');

    const removed = await request(app).delete(`/api/suppliers/${id}`);
    expect(removed.status).toBe(200);
    expect(await Supplier.countDocuments()).toBe(0);
  });

  it('rejects a duplicate supplier code with 409', async () => {
    await request(app).post('/api/suppliers').send(validSupplier);
    const duplicate = await request(app)
      .post('/api/suppliers')
      .send({ ...validSupplier, name: 'Another Supplier', code: 'NORTHWIND' });

    expect(duplicate.status).toBe(409);
  });

  it('returns only purchases belonging to the requested supplier', async () => {
    const [supplier, other] = await Supplier.create([
      validSupplier,
      { ...validSupplier, name: 'Other Supply', code: 'OTHER' },
    ]);
    const [purchase] = await Purchase.create([
      {
        purchaseNumber: 'PUR-TEST-1',
        supplier: supplier._id,
        items: [{ product: new mongoose.Types.ObjectId(), quantity: 1, unitPrice: 10 }],
        subtotal: 10,
        total: 10,
      },
      {
        purchaseNumber: 'PUR-TEST-2',
        supplier: other._id,
        items: [{ product: new mongoose.Types.ObjectId(), quantity: 1, unitPrice: 10 }],
        subtotal: 10,
        total: 10,
      },
    ]);

    const response = await request(app).get(`/api/suppliers/${supplier._id}/purchases`);

    expect(response.status).toBe(200);
    expect(response.body.data.map((item) => item._id)).toEqual([purchase.id]);
    expect(response.body.pagination.total).toBe(1);
  });
});

describe('customers', () => {
  it('supports create, read, update and delete', async () => {
    const created = await request(app).post('/api/customers').send(validCustomer);
    expect(created.status).toBe(201);
    expect(created.body.data.code).toBe('CONTOSO');

    const id = created.body.data._id;
    expect((await request(app).get(`/api/customers/${id}`)).status).toBe(200);

    const updated = await request(app)
      .put(`/api/customers/${id}`)
      .send({ name: 'Contoso Wholesale' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe('Contoso Wholesale');

    const removed = await request(app).delete(`/api/customers/${id}`);
    expect(removed.status).toBe(200);
    expect(await Customer.countDocuments()).toBe(0);
  });

  it('rejects a duplicate customer code with 409', async () => {
    await request(app).post('/api/customers').send(validCustomer);
    const duplicate = await request(app)
      .post('/api/customers')
      .send({ ...validCustomer, name: 'Another Customer', code: 'CONTOSO' });

    expect(duplicate.status).toBe(409);
  });

  it('returns only sales belonging to the requested customer', async () => {
    const [customer, other] = await Customer.create([
      validCustomer,
      { ...validCustomer, name: 'Other Market', code: 'OTHER' },
    ]);
    const [sale] = await Sale.create([
      {
        saleNumber: 'SALE-PARTY-1',
        customer: customer._id,
        items: [{ product: new mongoose.Types.ObjectId(), quantity: 1, unitPrice: 25 }],
        subtotal: 25,
        total: 25,
      },
      {
        saleNumber: 'SALE-PARTY-2',
        customer: other._id,
        items: [{ product: new mongoose.Types.ObjectId(), quantity: 1, unitPrice: 75 }],
        subtotal: 75,
        total: 75,
      },
    ]);

    const response = await request(app).get(`/api/customers/${customer._id}/sales`);

    expect(response.status).toBe(200);
    expect(response.body.data.map((item) => item._id)).toEqual([sale.id]);
    expect(response.body.pagination.total).toBe(1);
  });
});
