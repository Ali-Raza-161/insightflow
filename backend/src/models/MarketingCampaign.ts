import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IMarketingCampaign extends Document {
  userId: Types.ObjectId;
  name: string;
  channel: 'google' | 'meta' | 'email' | 'linkedin' | 'tiktok' | 'affiliate';
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  revenue: number;
  startDate: Date;
  endDate: Date;
  status: 'active' | 'paused' | 'completed';
  createdAt: Date;
  updatedAt: Date;
}

const marketingSchema = new Schema<IMarketingCampaign>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true },
    channel: {
      type: String,
      enum: ['google', 'meta', 'email', 'linkedin', 'tiktok', 'affiliate'],
      required: true,
    },
    spend: { type: Number, required: true },
    impressions: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
    conversions: { type: Number, default: 0 },
    revenue: { type: Number, default: 0 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['active', 'paused', 'completed'],
      default: 'completed',
    },
  },
  { timestamps: true }
);

export const MarketingCampaign = mongoose.model<IMarketingCampaign>(
  'MarketingCampaign',
  marketingSchema
);
