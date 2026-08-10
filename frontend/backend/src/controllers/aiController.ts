import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { asyncHandler } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import * as aiService from '../services/aiService';
import { logActivity } from '../utils/activity';

export const generateInsights = asyncHandler(async (req: AuthRequest, res: Response) => {
  const insights = await aiService.generateInsights(req.user!._id.toString());
  await logActivity({
    userId: req.user!._id,
    action: 'generate_insights',
    resource: 'ai',
    details: `Generated ${insights.length} insights`,
  });
  sendSuccess(res, insights, 'Insights generated');
});

export const getInsights = asyncHandler(async (req: AuthRequest, res: Response) => {
  const insights = await aiService.getInsights(req.user!._id.toString());
  sendSuccess(res, insights);
});

export const chat = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { message, sessionId } = req.body;
  const result = await aiService.chatWithData(
    req.user!._id.toString(),
    message,
    sessionId
  );
  sendSuccess(res, result);
});

export const getSessions = asyncHandler(async (req: AuthRequest, res: Response) => {
  const sessions = await aiService.getChatSessions(req.user!._id.toString());
  sendSuccess(res, sessions);
});

export const getSession = asyncHandler(async (req: AuthRequest, res: Response) => {
  const session = await aiService.getChatSession(
    req.user!._id.toString(),
    String(req.params.id)
  );
  sendSuccess(res, session);
});
