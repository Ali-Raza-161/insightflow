import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IAIInsight extends Document {
  userId: Types.ObjectId;
  type: 'summary' | 'revenue' | 'sales' | 'products' | 'customers' | 'anomaly' | 'recommendation';
  title: string;
  content: string;
  severity?: 'info' | 'warning' | 'critical' | 'positive';
  metrics?: Record<string, number | string>;
  periodStart?: Date;
  periodEnd?: Date;
  createdAt: Date;
}

const insightSchema = new Schema<IAIInsight>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: ['summary', 'revenue', 'sales', 'products', 'customers', 'anomaly', 'recommendation'],
      required: true,
    },
    title: { type: String, required: true },
    content: { type: String, required: true },
    severity: {
      type: String,
      enum: ['info', 'warning', 'critical', 'positive'],
      default: 'info',
    },
    metrics: Schema.Types.Mixed,
    periodStart: Date,
    periodEnd: Date,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const AIInsight = mongoose.model<IAIInsight>('AIInsight', insightSchema);
