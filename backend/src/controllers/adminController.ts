import { Response } from 'express';
import { User } from '../models/User';
import { ActivityLog } from '../models/ActivityLog';
import { ImportJob } from '../models/ImportJob';
import { Order } from '../models/Order';
import { AuthRequest } from '../middleware/auth';
import { asyncHandler, AppError } from '../utils/errors';
import { sendSuccess, sendPaginated } from '../utils/response';
import { logActivity } from '../utils/activity';

export const listUsers = asyncHandler(async (req: AuthRequest, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const search = (req.query.search as string) || '';
  const filter = search
    ? {
        $or: [
          { name: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } },
        ],
      }
    : {};

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('-password'),
    User.countDocuments(filter),
  ]);

  sendPaginated(res, users, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
});

export const createUser = asyncHandler(async (req: AuthRequest, res: Response) => {
  const { name, email, password, role } = req.body;
  const exists = await User.findOne({ email });
  if (exists) throw new AppError('Email already in use', 409);

  const user = await User.create({ name, email, password, role });
  await logActivity({
    userId: req.user!._id,
    action: 'create_user',
    resource: 'user',
    resourceId: user._id.toString(),
    details: `Created user ${email} with role ${role}`,
  });

  sendSuccess(
    res,
    {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    },
    'User created',
    201
  );
});

export const updateUser = asyncHandler(async (req: AuthRequest, res: Response) => {
  const user = await User.findById(req.params.id).select('+password');
  if (!user) throw new AppError('User not found', 404);

  const { name, email, role, isActive, password } = req.body;
  if (name) user.name = name;
  if (email) user.email = email;
  if (role) user.role = role;
  if (typeof isActive === 'boolean') user.isActive = isActive;
  if (password) user.password = password;
  await user.save();

  await logActivity({
    userId: req.user!._id,
    action: 'update_user',
    resource: 'user',
    resourceId: user._id.toString(),
    details: `Updated user ${user.email}`,
  });

  sendSuccess(res, {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
  });
});

export const deleteUser = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (req.params.id === req.user!._id.toString()) {
    throw new AppError('Cannot delete your own account', 400);
  }
  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) throw new AppError('User not found', 404);

  await logActivity({
    userId: req.user!._id,
    action: 'delete_user',
    resource: 'user',
    resourceId: String(req.params.id),
    details: `Deleted user ${user.email}`,
  });

  sendSuccess(res, null, 'User deleted');
});

export const getActivity = asyncHandler(async (req: AuthRequest, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 50;

  const [logs, total] = await Promise.all([
    ActivityLog.find()
      .populate('userId', 'name email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    ActivityLog.countDocuments(),
  ]);

  sendPaginated(res, logs, {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  });
});

export const getDatasets = asyncHandler(async (_req: AuthRequest, res: Response) => {
  const jobs = await ImportJob.find()
    .populate('userId', 'name email')
    .sort({ createdAt: -1 })
    .limit(50);
  sendSuccess(res, jobs);
});

export const getUsage = asyncHandler(async (_req: AuthRequest, res: Response) => {
  const [users, orders, imports, logins] = await Promise.all([
    User.countDocuments(),
    Order.countDocuments(),
    ImportJob.countDocuments(),
    ActivityLog.countDocuments({
      action: 'login',
      createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
    }),
  ]);

  const usersByRole = await User.aggregate([
    { $group: { _id: '$role', count: { $sum: 1 } } },
  ]);

  sendSuccess(res, {
    users,
    orders,
    imports,
    weeklyLogins: logins,
    usersByRole: usersByRole.map((r) => ({ role: r._id, count: r.count })),
    activeUsers: await User.countDocuments({ isActive: true }),
  });
});
