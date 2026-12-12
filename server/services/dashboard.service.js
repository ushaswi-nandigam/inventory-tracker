import { Product } from '../models/Product.js';
import { Purchase } from '../models/Purchase.js';
import { Sale } from '../models/Sale.js';

const EMPTY_TOTALS = {
  totalProducts: 0,
  totalInventoryQuantity: 0,
  totalInventoryValue: 0,
  lowStockCount: 0,
  outOfStockCount: 0,
};

async function getInventoryTotals() {
  const [totals] = await Product.aggregate([
    { $match: { isActive: true } },
    {
      $group: {
        _id: null,
        totalProducts: { $sum: 1 },
        totalInventoryQuantity: { $sum: '$currentStock' },
        totalInventoryValue: {
          $sum: { $multiply: ['$currentStock', '$purchasePrice'] },
        },
        lowStockCount: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $gt: ['$currentStock', 0] },
                  { $lte: ['$currentStock', '$reorderLevel'] },
                ],
              },
              1,
              0,
            ],
          },
        },
        outOfStockCount: { $sum: { $cond: [{ $eq: ['$currentStock', 0] }, 1, 0] } },
      },
    },
    { $project: { _id: 0 } },
  ]);
  return totals ?? EMPTY_TOTALS;
}

async function getTransactionTotals(Model, status) {
  const [totals] = await Model.aggregate([
    { $match: { status } },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        value: { $sum: '$total' },
      },
    },
    { $project: { _id: 0 } },
  ]);
  return totals ?? { count: 0, value: 0 };
}

async function getBestSellingProducts() {
  return Sale.aggregate([
    { $match: { status: 'confirmed' } },
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.product',
        quantitySold: { $sum: '$items.quantity' },
        revenue: { $sum: { $multiply: ['$items.quantity', '$items.unitPrice'] } },
      },
    },
    { $sort: { quantitySold: -1, _id: 1 } },
    { $limit: 5 },
    {
      $lookup: {
        from: Product.collection.name,
        localField: '_id',
        foreignField: '_id',
        as: 'product',
      },
    },
    { $unwind: '$product' },
    {
      $project: {
        _id: 0,
        product: { _id: '$product._id', name: '$product.name', sku: '$product.sku' },
        quantitySold: 1,
        revenue: 1,
      },
    },
  ]);
}

async function getRecentTransactions() {
  return Purchase.aggregate([
    {
      $project: {
        _id: 1,
        transactionNumber: '$purchaseNumber',
        type: { $literal: 'purchase' },
        party: '$supplier',
        total: 1,
        status: 1,
        createdAt: 1,
      },
    },
    {
      $unionWith: {
        coll: Sale.collection.name,
        pipeline: [
          {
            $project: {
              _id: 1,
              transactionNumber: '$saleNumber',
              type: { $literal: 'sale' },
              party: '$customer',
              total: 1,
              status: 1,
              createdAt: 1,
            },
          },
        ],
      },
    },
    { $sort: { createdAt: -1, _id: -1 } },
    { $limit: 10 },
  ]);
}

export async function getDashboardSummary() {
  const [inventory, sales, purchases, bestSellingProducts, recentTransactions] =
    await Promise.all([
      getInventoryTotals(),
      getTransactionTotals(Sale, 'confirmed'),
      getTransactionTotals(Purchase, 'received'),
      getBestSellingProducts(),
      getRecentTransactions(),
    ]);

  return {
    ...inventory,
    totalSales: sales.count,
    totalSalesValue: sales.value,
    totalPurchases: purchases.count,
    totalPurchasesValue: purchases.value,
    bestSellingProducts,
    recentTransactions,
  };
}

export async function getSalesTrend(now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
  const rows = await Sale.aggregate([
    {
      $match: {
        status: 'confirmed',
        createdAt: { $gte: start },
      },
    },
    {
      $group: {
        _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
        sales: { $sum: 1 },
        revenue: { $sum: '$total' },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } },
  ]);

  const byMonth = new Map(
    rows.map((row) => [`${row._id.year}-${row._id.month}`, row]),
  );
  return Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + index, 1));
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + 1;
    const row = byMonth.get(`${year}-${month}`);
    return {
      year,
      month,
      sales: row?.sales ?? 0,
      revenue: row?.revenue ?? 0,
    };
  });
}

export default { getDashboardSummary, getSalesTrend };
