import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IExpense extends Document {
  userId: Types.ObjectId;
  category: string;
  description: string;
  amount: number;
  date: Date;
  vendor?: string;
  createdAt: Date;
  updatedAt: Date;
}

const expenseSchema = new Schema<IExpense>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: { type: String, required: true },
    description: { type: String, required: true },
    amount: { type: Number, required: true },
    date: { type: Date, required: true, index: true },
    vendor: String,
  },
  { timestamps: true }
);

export const Expense = mongoose.model<IExpense>('Expense', expenseSchema);
