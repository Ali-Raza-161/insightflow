import crypto from 'crypto';
import { Request, Response } from 'express';
import { User } from '../models/User';
import { signToken } from '../utils/jwt';
import { AppError, asyncHandler } from '../utils/errors';
import { sendSuccess } from '../utils/response';
import { logActivity } from '../utils/activity';
import { AuthRequest } from '../middleware/auth';
import { config } from '../config';

function sanitizeUser(user: {
  _id: unknown;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  avatar?: string;
  lastLogin?: Date;
  createdAt?: Date;
}) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    avatar: user.avatar,
    lastLogin: user.lastLogin,
    createdAt: user.createdAt,
  };
}

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, password, role } = req.body;

  const existing = await User.findOne({ email });
  if (existing) throw new AppError('Email already registered', 409);

  const userCount = await User.countDocuments();
  const assignedRole = userCount === 0 ? 'admin' : role || 'analyst';

  const user = await User.create({ name, email, password, role: assignedRole });

  const token = signToken({
    userId: user._id.toString(),
    email: user.email,
    role: user.role,
  });

  await logActivity({
    userId: user._id,
    action: 'register',
    resource: 'auth',
    details: `User registered: ${email}`,
    ip: req.ip,
  });

  sendSuccess(res, { user: sanitizeUser(user), token }, 'Registration successful', 201);
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401);
  }

  if (!user.isActive) {
    throw new AppError('Account is disabled. Contact an administrator.', 403);
  }

  user.lastLogin = new Date();
  await user.save({ validateBeforeSave: false });

  const token = signToken({
    userId: user._id.toString(),
    email: user.email,
    role: user.role,
  });

  await logActivity({
    userId: user._id,
    action: 'login',
    resource: 'auth',
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });

  sendSuccess(res, { user: sanitizeUser(user), token }, 'Login successful');
});

export const me = asyncHandler(async (req: AuthRequest, res: Response) => {
  sendSuccess(res, { user: sanitizeUser(req.user!) });
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body;
  const user = await User.findOne({ email });

  // Always return success to prevent email enumeration
  if (!user) {
    sendSuccess(res, null, 'If that email exists, a reset link has been sent');
    return;
  }

  const resetToken = crypto.randomBytes(32).toString('hex');
  user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
  user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000);
  await user.save({ validateBeforeSave: false });

  const resetUrl = `${config.frontendUrl}/reset-password?token=${resetToken}`;

  // In production, send email via SMTP. In dev, log the link.
  if (config.smtp.host) {
    try {
      const nodemailer = await import('nodemailer');
      const transporter = nodemailer.createTransport({
        host: config.smtp.host,
        port: config.smtp.port,
        auth: { user: config.smtp.user, pass: config.smtp.pass },
      });
      await transporter.sendMail({
        from: config.smtp.from,
        to: user.email,
        subject: 'InsightFlow — Password Reset',
        html: `<p>Click to reset your password:</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>This link expires in 1 hour.</p>`,
      });
    } catch (err) {
      console.error('Email send failed:', err);
    }
  } else {
    console.log(`[Password Reset] ${email}: ${resetUrl}`);
  }

  await logActivity({
    userId: user._id,
    action: 'forgot_password',
    resource: 'auth',
    ip: req.ip,
  });

  sendSuccess(
    res,
    config.nodeEnv === 'development' ? { resetUrl } : null,
    'If that email exists, a reset link has been sent'
  );
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const { token, password } = req.body;
  const hashed = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    resetPasswordToken: hashed,
    resetPasswordExpires: { $gt: new Date() },
  }).select('+resetPasswordToken +resetPasswordExpires +password');

  if (!user) throw new AppError('Invalid or expired reset token', 400);

  user.password = password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();

  await logActivity({
    userId: user._id,
    action: 'reset_password',
    resource: 'auth',
    ip: req.ip,
  });

  sendSuccess(res, null, 'Password reset successful');
});
