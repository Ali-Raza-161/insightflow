import { ActivityLog } from '../models/ActivityLog';
import { Types } from 'mongoose';

export async function logActivity(params: {
  userId?: string | Types.ObjectId;
  action: string;
  resource: string;
  resourceId?: string;
  details?: string;
  ip?: string;
  userAgent?: string;
}): Promise<void> {
  try {
    await ActivityLog.create({
      userId: params.userId,
      action: params.action,
      resource: params.resource,
      resourceId: params.resourceId,
      details: params.details,
      ip: params.ip,
      userAgent: params.userAgent,
    });
  } catch (error) {
    console.error('Failed to log activity:', error);
  }
}
