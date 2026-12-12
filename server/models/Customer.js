import mongoose from 'mongoose';

const customerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
      maxlength: [200, 'Customer name cannot exceed 200 characters'],
    },
    code: {
      type: String,
      required: [true, 'Customer code is required'],
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: [30, 'Customer code cannot exceed 30 characters'],
    },
    contactName: { type: String, trim: true, default: '' },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      validate: {
        validator: (v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
        message: 'Invalid email address',
      },
    },
    phone: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    /** GST / VAT / tax registration number, where the business has one. */
    taxId: { type: String, trim: true, uppercase: true, default: '' },
    notes: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

customerSchema.index({ name: 1 });

export const Customer = mongoose.model('Customer', customerSchema);
export default Customer;
