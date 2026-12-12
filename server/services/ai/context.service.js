import { Product } from '../../models/Product.js';
import { Purchase } from '../../models/Purchase.js';
import { Sale } from '../../models/Sale.js';
import { getDashboardSummary } from '../dashboard.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_CONTEXT_CHARS = 12_000;

async function getSlowMovingProducts(since) {
  return Product.aggregate([
    { $match: { isActive: true } },
    {
      $lookup: {
        from: Sale.collection.name,
        let: { productId: '$_id' },
        pipeline: [
          { $match: { status: 'confirmed', createdAt: { $gte: since } } },
          { $unwind: '$items' },
          { $match: { $expr: { $eq: ['$items.product', '$$productId'] } } },
          { $group: { _id: null, quantitySold: { $sum: '$items.quantity' } } },
        ],
        as: 'sales',
      },
    },
    {
      $addFields: {
        quantitySold90Days: {
          $ifNull: [{ $arrayElemAt: ['$sales.quantitySold', 0] }, 0],
        },
      },
    },
    { $sort: { quantitySold90Days: 1, currentStock: -1, name: 1 } },
    { $limit: 10 },
    {
      $project: {
        _id: 1,
        name: 1,
        sku: 1,
        currentStock: 1,
        quantitySold90Days: 1,
      },
    },
  ]);
}

async function getRecentTransactionSummary(Model, status, since) {
  const [summary] = await Model.aggregate([
    { $match: { status, createdAt: { $gte: since } } },
    {
      $group: {
        _id: null,
        count: { $sum: 1 },
        value: { $sum: '$total' },
      },
    },
    { $project: { _id: 0 } },
  ]);
  return summary ?? { count: 0, value: 0 };
}

function capContext(context) {
  const capped = { ...context };
  const arrays = ['lowStockProducts', 'outOfStockProducts', 'slowMovingProducts'];

  while (JSON.stringify(capped).length > MAX_CONTEXT_CHARS) {
    const largest = arrays
      .filter((key) => capped[key].length > 0)
      .sort((a, b) => capped[b].length - capped[a].length)[0];
    if (!largest) break;
    capped[largest] = capped[largest].slice(0, -1);
  }

  return capped;
}

export async function buildAIContext(now = new Date()) {
  const cutoff90Days = new Date(now.getTime() - 90 * DAY_MS);
  const cutoff30Days = new Date(now.getTime() - 30 * DAY_MS);

  const [
    dashboard,
    lowStockProducts,
    outOfStockProducts,
    slowMovingProducts,
    recentSales,
    recentPurchases,
  ] = await Promise.all([
    getDashboardSummary(),
    Product.find({
      isActive: true,
      currentStock: { $gt: 0 },
      $expr: { $lte: ['$currentStock', '$reorderLevel'] },
    })
      .select('name sku currentStock reorderLevel')
      .limit(20)
      .lean(),
    Product.find({ isActive: true, currentStock: 0 })
      .select('name sku currentStock reorderLevel')
      .limit(20)
      .lean(),
    getSlowMovingProducts(cutoff90Days),
    getRecentTransactionSummary(Sale, 'confirmed', cutoff30Days),
    getRecentTransactionSummary(Purchase, 'received', cutoff30Days),
  ]);

  return capContext({
    generatedAt: now.toISOString(),
    inventory: {
      totalProducts: dashboard.totalProducts,
      totalInventoryQuantity: dashboard.totalInventoryQuantity,
      totalInventoryValue: dashboard.totalInventoryValue,
      lowStockCount: dashboard.lowStockCount,
      outOfStockCount: dashboard.outOfStockCount,
    },
    lowStockProducts,
    outOfStockProducts,
    bestSellingProducts: dashboard.bestSellingProducts,
    slowMovingProducts,
    recentSales,
    recentPurchases,
  });
}

export default { buildAIContext };
