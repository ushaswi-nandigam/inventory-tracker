import mongoose from 'mongoose';

export const SALE_STATUSES = ['draft', 'confirmed', 'cancelled'];

const saleItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'Quantity must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'Quantity must be a whole number',
      },
    },
    unitPrice: {
      type: Number,
      required: true,
      min: [0, 'Unit price cannot be negative'],
    },
  },
  { _id: false },
);

const saleSchema = new mongoose.Schema(
  {
    saleNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      immutable: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    items: {
      type: [saleItemSchema],
      required: true,
      validate: {
        validator: (items) => items.length > 0,
        message: 'A sale must contain at least one item',
      },
    },
    subtotal: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: { values: SALE_STATUSES, message: '{VALUE} is not a valid sale status' },
      default: 'draft',
      index: true,
    },
    confirmedAt: { type: Date, default: null },
    /**
     * Records whether this sale's stock deduction actually landed.
     *
     * Status alone cannot answer that: confirmation sets the status first and
     * deducts second, so a crash between the two leaves a `confirmed` sale
     * that never moved stock. Cancelling such a sale on the strength of its
     * status would restore units that were never taken, creating stock out of
     * nothing. Restoration is therefore gated on this flag, and flipping it
     * back to false is what makes a restore happen at most once.
     */
    stockApplied: { type: Boolean, default: false },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true },
);

saleSchema.index({ customer: 1, createdAt: -1 });
saleSchema.index({ status: 1, createdAt: -1 });

export const Sale = mongoose.model('Sale', saleSchema);
export default Sale;
