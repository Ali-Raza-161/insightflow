import { Router } from 'express';
import * as reports from '../controllers/reportController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/types', reports.listReportTypes);
router.get('/export/csv', reports.exportCsv);
router.get('/export/excel', reports.exportExcel);
router.get('/export/pdf', reports.exportPdf);

export default router;
