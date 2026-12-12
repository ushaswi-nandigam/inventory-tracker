import mongoose from 'mongoose';

export const MOVEMENT_TYPES = ['purchase', 'sale', 'adjustment'];
export const REFERENCE_TYPES = ['Purchase', 'Sale', 'Manual'];

/**
 * The audit trail. Append-only: rows are never updated or deleted, so a
 * cancellation is recorded as a compensating movement rather than by erasing
 * history. `quantity` is signed — positive adds stock, negative removes it —
 * and previousStock/newStock make every row independently checkable.
 */
const stockMovementSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: { values: MOVEMENT_TYPES, message: '{VALUE} is not a valid movement type' },
      required: true,
      index: true,
    },
    quantity: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => value !== 0,
        message: 'Movement quantity cannot be zero',
      },
    },
    previousStock: { type: Number, required: true, min: 0 },
    newStock: { type: Number, required: true, min: 0 },
    referenceType: {
      type: String,
      enum: { values: REFERENCE_TYPES, message: '{VALUE} is not a valid reference type' },
      default: 'Manual',
    },
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    reason: { type: String, trim: true, default: '' },
  },
  { timestamps: true },
);

// The two reads the UI actually performs: a product's history, and the
// most recent movements overall.
stockMovementSchema.index({ product: 1, createdAt: -1 });
stockMovementSchema.index({ createdAt: -1 });

export const StockMovement = mongoose.model('StockMovement', stockMovementSchema);
export default StockMovement;
