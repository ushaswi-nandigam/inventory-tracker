import mongoose from 'mongoose';

export const PURCHASE_STATUSES = ['draft', 'ordered', 'received', 'cancelled'];

const purchaseItemSchema = new mongoose.Schema(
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

const purchaseSchema = new mongoose.Schema(
  {
    purchaseNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      immutable: true,
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      required: true,
      index: true,
    },
    items: {
      type: [purchaseItemSchema],
      required: true,
      validate: {
        validator: (items) => items.length > 0,
        message: 'A purchase must contain at least one item',
      },
    },
    subtotal: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: { values: PURCHASE_STATUSES, message: '{VALUE} is not a valid purchase status' },
      default: 'draft',
      index: true,
    },
    receivedAt: { type: Date, default: null },
    /**
     * Records whether this purchase's stock increase actually landed.
     *
     * Receiving sets the status first and adds stock second, so a crash
     * between the two leaves a `received` purchase whose stock was never
     * added. Without this flag that state is unrecoverable: receiving again is
     * refused as a duplicate and cancelling is refused because it is received.
     * With it, receiving again finishes the job instead.
     */
    stockApplied: { type: Boolean, default: false },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true },
);

purchaseSchema.index({ supplier: 1, createdAt: -1 });
purchaseSchema.index({ status: 1, createdAt: -1 });

export const Purchase = mongoose.model('Purchase', purchaseSchema);
export default Purchase;
