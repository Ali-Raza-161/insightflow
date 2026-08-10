import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IImportJob extends Document {
  userId: Types.ObjectId;
  fileName: string;
  fileType: 'csv' | 'xlsx';
  dataType: 'orders' | 'customers' | 'products' | 'expenses' | 'marketing' | 'generic';
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'partial';
  totalRows: number;
  successRows: number;
  errorRows: number;
  importErrors: Array<{ row: number; field?: string; message: string }>;
  columns: string[];
  preview: Record<string, unknown>[];
  createdAt: Date;
  updatedAt: Date;
}

const importJobSchema = new Schema<IImportJob>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    fileName: { type: String, required: true },
    fileType: { type: String, enum: ['csv', 'xlsx'], required: true },
    dataType: {
      type: String,
      enum: ['orders', 'customers', 'products', 'expenses', 'marketing', 'generic'],
      default: 'generic',
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed', 'partial'],
      default: 'pending',
    },
    totalRows: { type: Number, default: 0 },
    successRows: { type: Number, default: 0 },
    errorRows: { type: Number, default: 0 },
    importErrors: [
      {
        row: Number,
        field: String,
        message: String,
      },
    ],
    columns: [String],
    preview: [Schema.Types.Mixed],
  },
  { timestamps: true }
);

export const ImportJob = mongoose.model<IImportJob>('ImportJob', importJobSchema);
