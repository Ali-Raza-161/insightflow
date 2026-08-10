import { Router } from 'express';
import * as importCtrl from '../controllers/importController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.post(
  '/upload',
  authorize('admin', 'manager', 'analyst'),
  importCtrl.upload.single('file'),
  importCtrl.uploadFile
);
router.get('/history', importCtrl.getHistory);
router.get('/:id', importCtrl.getJob);

export default router;
