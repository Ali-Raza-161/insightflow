import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ICustomer extends Document {
  userId: Types.ObjectId;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  segment: 'enterprise' | 'smb' | 'startup' | 'individual';
  status: 'active' | 'churned' | 'prospect';
  lifetimeValue: number;
  totalOrders: number;
  acquiredAt: Date;
  lastOrderAt?: Date;
  country: string;
  city?: string;
  createdAt: Date;
  updatedAt: Date;
}

const customerSchema = new Schema<ICustomer>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: String,
    company: String,
    segment: {
      type: String,
      enum: ['enterprise', 'smb', 'startup', 'individual'],
      default: 'smb',
    },
    status: {
      type: String,
      enum: ['active', 'churned', 'prospect'],
      default: 'active',
    },
    lifetimeValue: { type: Number, default: 0 },
    totalOrders: { type: Number, default: 0 },
    acquiredAt: { type: Date, default: Date.now },
    lastOrderAt: Date,
    country: { type: String, default: 'United States' },
    city: String,
  },
  { timestamps: true }
);

customerSchema.index({ userId: 1, email: 1 });

export const Customer = mongoose.model<ICustomer>('Customer', customerSchema);
