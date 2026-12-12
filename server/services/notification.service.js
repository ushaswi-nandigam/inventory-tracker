import { Notification } from '../models/Notification.js';
import { Product } from '../models/Product.js';
import { Purchase } from '../models/Purchase.js';
import { ApiError } from '../utils/ApiError.js';

const DAY_MS = 24 * 60 * 60 * 1000;

async function deriveAlerts(now = new Date()) {
  const expiringBefore = new Date(now.getTime() + 30 * DAY_MS);
  const overdueBefore = new Date(now.getTime() - 7 * DAY_MS);

  const [outOfStock, lowStock, expiring, overduePurchases] = await Promise.all([
    Product.find({ isActive: true, currentStock: 0 }).select('name sku currentStock reorderLevel'),
    Product.find({
      isActive: true,
      currentStock: { $gt: 0 },
      $expr: { $lte: ['$currentStock', '$reorderLevel'] },
    }).select('name sku currentStock reorderLevel'),
    Product.find({
      isActive: true,
      expiryDate: { $gte: now, $lte: expiringBefore },
    }).select('name sku expiryDate'),
    Purchase.find({ status: 'ordered', createdAt: { $lt: overdueBefore } })
      .populate('supplier', 'name code')
      .select('purchaseNumber supplier createdAt'),
  ]);

  return [
    ...outOfStock.map((product) => ({
      alertKey: `out-of-stock-${product.id}`,
      fingerprint: `stock:${product.currentStock}`,
      type: 'out_of_stock',
      title: 'Out of stock',
      message: `${product.name} (${product.sku}) is out of stock`,
      product,
      createdAt: now,
    })),
    ...lowStock.map((product) => ({
      alertKey: `low-stock-${product.id}`,
      fingerprint: `stock:${product.currentStock}`,
      type: 'low_stock',
      title: 'Low stock',
      message: `${product.name} (${product.sku}) has ${product.currentStock} remaining; reorder level is ${product.reorderLevel}`,
      product,
      createdAt: now,
    })),
    ...expiring.map((product) => ({
      alertKey: `expiring-${product.id}`,
      fingerprint: `expiry:${product.expiryDate.toISOString()}`,
      type: 'expiring',
      title: 'Product expiring soon',
      message: `${product.name} (${product.sku}) expires on ${product.expiryDate.toISOString()}`,
      product,
      createdAt: now,
    })),
    ...overduePurchases.map((purchase) => ({
      alertKey: `overdue-purchase-${purchase.id}`,
      fingerprint: `purchase:${purchase.id}`,
      type: 'overdue_purchase',
      title: 'Purchase awaiting receipt',
      message: `${purchase.purchaseNumber} has been ordered for more than 7 days`,
      purchase,
      createdAt: now,
    })),
  ];
}

export async function listNotifications() {
  const alerts = await deriveAlerts();
  if (alerts.length === 0) return [];

  const acknowledgements = await Notification.find({
    alertKey: { $in: alerts.map((alert) => alert.alertKey) },
    acknowledgedAt: { $ne: null },
  }).select('alertKey acknowledgedFingerprint');

  // Suppress only while the acknowledged situation still holds. A different
  // fingerprint means the condition moved on and deserves to be seen again.
  const acknowledged = new Map(
    acknowledgements.map((item) => [item.alertKey, item.acknowledgedFingerprint]),
  );

  return alerts.filter((alert) => {
    if (!acknowledged.has(alert.alertKey)) return true;
    return acknowledged.get(alert.alertKey) !== alert.fingerprint;
  });
}

export async function getNotificationCount() {
  return (await listNotifications()).length;
}

export async function acknowledgeNotification(alertKey) {
  const alert = (await deriveAlerts()).find((item) => item.alertKey === alertKey);
  if (!alert) throw ApiError.notFound('Notification not found');

  const notification = await Notification.findOneAndUpdate(
    { alertKey },
    {
      $setOnInsert: {
        type: alert.type,
        product: alert.product?._id ?? null,
        purchase: alert.purchase?._id ?? null,
      },
      $set: { acknowledgedAt: new Date(), acknowledgedFingerprint: alert.fingerprint },
    },
    { returnDocument: 'after', upsert: true, runValidators: true },
  );
  return notification;
}

export default { listNotifications, getNotificationCount, acknowledgeNotification };
