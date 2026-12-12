import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';

import { createApp } from '../app.js';
import { Customer } from '../models/Customer.js';
import { Product } from '../models/Product.js';
import { Purchase } from '../models/Purchase.js';
import { Sale } from '../models/Sale.js';
import { Supplier } from '../models/Supplier.js';
import { clearTestDB, connectTestDB, disconnectTestDB } from './helpers/db.js';

const app = createApp();

beforeAll(async () => {
  await connectTestDB();
  await Promise.all([
    Product.syncIndexes(),
    Supplier.syncIndexes(),
    Customer.syncIndexes(),
    Purchase.syncIndexes(),
    Sale.syncIndexes(),
  ]);
});

afterAll(async () => {
  await disconnectTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

describe('GET /api/dashboard/summary', () => {
  it('returns zero figures and empty arrays for an empty database', async () => {
    const response = await request(app).get('/api/dashboard/summary');

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      totalProducts: 0,
      totalInventoryQuantity: 0,
      totalInventoryValue: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
      totalSales: 0,
      totalSalesValue: 0,
      totalPurchases: 0,
      totalPurchasesValue: 0,
      bestSellingProducts: [],
      recentTransactions: [],
    });
  });

  it('matches each aggregate to known product, sale and purchase fixtures', async () => {
    const [supplier, customer] = await Promise.all([
      Supplier.create({ name: 'Dashboard Supplier', code: 'DASH-SUPPLIER' }),
      Customer.create({ name: 'Dashboard Customer', code: 'DASH-CUSTOMER' }),
    ]);
    const [inStock, outOfStock] = await Product.create([
      {
        name: 'Dashboard Widget',
        sku: 'DASH-WIDGET',
        category: 'Widgets',
        purchasePrice: 2,
        sellingPrice: 10,
        currentStock: 5,
        reorderLevel: 5,
      },
      {
        name: 'Empty Gadget',
        sku: 'DASH-GADGET',
        category: 'Gadgets',
        purchasePrice: 4,
        sellingPrice: 12,
        currentStock: 0,
        reorderLevel: 1,
      },
      {
        name: 'Inactive Product',
        sku: 'DASH-INACTIVE',
        category: 'Other',
        purchasePrice: 100,
        sellingPrice: 100,
        currentStock: 50,
        reorderLevel: 1,
        isActive: false,
      },
    ]);

    await Sale.create([
      {
        saleNumber: 'SALE-DASH-1',
        customer: customer._id,
        items: [{ product: inStock._id, quantity: 3, unitPrice: 10 }],
        subtotal: 30,
        total: 30,
        status: 'confirmed',
      },
      {
        saleNumber: 'SALE-DASH-2',
        customer: customer._id,
        items: [{ product: inStock._id, quantity: 2, unitPrice: 10 }],
        subtotal: 20,
        total: 20,
        status: 'confirmed',
      },
      {
        saleNumber: 'SALE-DASH-CANCELLED',
        customer: customer._id,
        items: [{ product: outOfStock._id, quantity: 100, unitPrice: 10 }],
        subtotal: 1000,
        total: 1000,
        status: 'cancelled',
      },
    ]);
    await Purchase.create([
      {
        purchaseNumber: 'PUR-DASH-1',
        supplier: supplier._id,
        items: [{ product: inStock._id, quantity: 2, unitPrice: 2 }],
        subtotal: 4,
        total: 4,
        status: 'received',
      },
      {
        purchaseNumber: 'PUR-DASH-2',
        supplier: supplier._id,
        items: [{ product: outOfStock._id, quantity: 4, unitPrice: 2 }],
        subtotal: 8,
        total: 8,
        status: 'received',
      },
      {
        purchaseNumber: 'PUR-DASH-DRAFT',
        supplier: supplier._id,
        items: [{ product: inStock._id, quantity: 10, unitPrice: 2 }],
        subtotal: 20,
        total: 20,
        status: 'draft',
      },
    ]);

    const response = await request(app).get('/api/dashboard/summary');

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      totalProducts: 2,
      totalInventoryQuantity: 5,
      totalInventoryValue: 10,
      lowStockCount: 1,
      outOfStockCount: 1,
      totalSales: 2,
      totalSalesValue: 50,
      totalPurchases: 2,
      totalPurchasesValue: 12,
    });
    expect(response.body.data.bestSellingProducts).toEqual([
      {
        product: {
          _id: String(inStock._id),
          name: 'Dashboard Widget',
          sku: 'DASH-WIDGET',
        },
        quantitySold: 5,
        revenue: 50,
      },
    ]);
    expect(response.body.data.recentTransactions).toHaveLength(6);
  });
});

describe('GET /api/dashboard/sales-trend', () => {
  it('returns twelve months with database totals and zero-filled empty months', async () => {
    const customer = await Customer.create({ name: 'Trend Customer', code: 'TREND-CUSTOMER' });
    const product = await Product.create({
      name: 'Trend Item',
      sku: 'TREND-ITEM',
      category: 'Test',
      purchasePrice: 1,
      sellingPrice: 2,
    });
    await Sale.create({
      saleNumber: 'SALE-TREND-1',
      customer: customer._id,
      items: [{ product: product._id, quantity: 2, unitPrice: 9 }],
      subtotal: 18,
      total: 18,
      status: 'confirmed',
    });

    const response = await request(app).get('/api/dashboard/sales-trend');

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(12);
    expect(response.body.data.at(-1)).toMatchObject({ sales: 1, revenue: 18 });
    expect(response.body.data.slice(0, -1).every(({ sales, revenue }) => sales === 0 && revenue === 0))
      .toBe(true);
  });
});
