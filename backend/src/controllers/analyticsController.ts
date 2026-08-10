import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { asyncHandler } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import * as analytics from '../services/analyticsService';

export const getDashboard = asyncHandler(async (req: AuthRequest, res: Response) => {
  const data = await analytics.getDashboardMetrics(
    req.user!._id.toString(),
    req.query.startDate as string | undefined,
    req.query.endDate as string | undefined
  );
  sendSuccess(res, data);
});

export const getSales = asyncHandler(async (req: AuthRequest, res: Response) => {
  const data = await analytics.getSalesAnalytics(
    req.user!._id.toString(),
    req.query.startDate as string | undefined,
    req.query.endDate as string | undefined
  );
  sendSuccess(res, data);
});

export const getRevenue = asyncHandler(async (req: AuthRequest, res: Response) => {
  const data = await analytics.getRevenueAnalytics(
    req.user!._id.toString(),
    req.query.startDate as string | undefined,
    req.query.endDate as string | undefined
  );
  sendSuccess(res, data);
});

export const getCustomers = asyncHandler(async (req: AuthRequest, res: Response) => {
  const data = await analytics.getCustomerAnalytics(
    req.user!._id.toString(),
    req.query.startDate as string | undefined,
    req.query.endDate as string | undefined
  );
  sendSuccess(res, data);
});

export const getProducts = asyncHandler(async (req: AuthRequest, res: Response) => {
  const data = await analytics.getProductAnalytics(req.user!._id.toString());
  sendSuccess(res, data);
});

export const getProfitLoss = asyncHandler(async (req: AuthRequest, res: Response) => {
  const data = await analytics.getProfitLoss(
    req.user!._id.toString(),
    req.query.startDate as string | undefined,
    req.query.endDate as string | undefined
  );
  sendSuccess(res, data);
});

export const getMarketing = asyncHandler(async (req: AuthRequest, res: Response) => {
  const data = await analytics.getMarketingAnalytics(req.user!._id.toString());
  sendSuccess(res, data);
});
