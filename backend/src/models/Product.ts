import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IProduct extends Document {
  userId: Types.ObjectId;
  name: string;
  sku: string;
  category: string;
  price: number;
  cost: number;
  stock: number;
  status: 'active' | 'discontinued' | 'out_of_stock';
  description?: string;
  unitsSold: number;
  revenue: number;
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<IProduct>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true },
    sku: { type: String, required: true },
    category: { type: String, required: true },
    price: { type: Number, required: true },
    cost: { type: Number, required: true },
    stock: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['active', 'discontinued', 'out_of_stock'],
      default: 'active',
    },
    description: String,
    unitsSold: { type: Number, default: 0 },
    revenue: { type: Number, default: 0 },
  },
  { timestamps: true }
);

productSchema.index({ userId: 1, sku: 1 }, { unique: true });

export const Product = mongoose.model<IProduct>('Product', productSchema);
