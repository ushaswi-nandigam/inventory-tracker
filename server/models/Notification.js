import mongoose from 'mongoose';

export const NOTIFICATION_TYPES = [
  'low_stock',
  'out_of_stock',
  'expiring',
  'overdue_purchase',
];

const notificationSchema = new mongoose.Schema(
  {
    alertKey: { type: String, required: true, unique: true },
    type: {
      type: String,
      enum: { values: NOTIFICATION_TYPES, message: '{VALUE} is not a valid notification type' },
      required: true,
    },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
    purchase: { type: mongoose.Schema.Types.ObjectId, ref: 'Purchase', default: null },
    acknowledgedAt: { type: Date, default: null },
    /**
     * The triggering condition as it stood when the alert was acknowledged —
     * for stock alerts, the quantity at that moment.
     *
     * alertKey is stable per product and type, so suppressing on the key alone
     * silences that product's alert permanently: restock it, sell it back down,
     * and the warning never returns. Comparing this fingerprint instead means
     * the acknowledgement only covers the situation that was actually seen and
     * dismissed, and a changed quantity raises the alert again.
     */
    acknowledgedFingerprint: { type: String, default: null },
  },
  { timestamps: true },
);

notificationSchema.index({ acknowledgedAt: 1 });

export const Notification = mongoose.model('Notification', notificationSchema);
export default Notification;
