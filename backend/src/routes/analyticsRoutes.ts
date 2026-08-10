import { Router } from 'express';
import * as analytics from '../controllers/analyticsController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/dashboard', analytics.getDashboard);
router.get('/sales', analytics.getSales);
router.get('/revenue', analytics.getRevenue);
router.get('/customers', analytics.getCustomers);
router.get('/products', analytics.getProducts);
router.get('/profit-loss', analytics.getProfitLoss);
router.get('/marketing', analytics.getMarketing);

export default router;
