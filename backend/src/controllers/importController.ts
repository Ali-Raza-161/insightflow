import { Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { AuthRequest } from '../middleware/auth';
import { asyncHandler, AppError } from '../utils/errors';
import { sendSuccess, sendPaginated } from '../utils/response';
import * as importService from '../services/importService';
import { logActivity } from '../utils/activity';

const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['.csv', '.xlsx', '.xls'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowed.includes(ext)) {
      cb(new AppError('Only CSV and Excel files are allowed', 400) as unknown as Error);
      return;
    }
    cb(null, true);
  },
});

export const uploadFile = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.file) throw new AppError('No file uploaded', 400);

  const job = await importService.processImport(
    req.user!._id.toString(),
    req.file,
    req.body.dataType
  );

  await logActivity({
    userId: req.user!._id,
    action: 'import',
    resource: 'import',
    resourceId: job._id.toString(),
    details: `Imported ${job.fileName}: ${job.successRows}/${job.totalRows} rows`,
  });

  sendSuccess(res, job, 'Import completed', 201);
});

export const getHistory = asyncHandler(async (req: AuthRequest, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const result = await importService.getImportHistory(
    req.user!._id.toString(),
    page,
    limit
  );
  sendPaginated(res, result.jobs, result.pagination);
});

export const getJob = asyncHandler(async (req: AuthRequest, res: Response) => {
  const job = await importService.getImportJob(
    req.user!._id.toString(),
    String(req.params.id)
  );
  sendSuccess(res, job);
});
