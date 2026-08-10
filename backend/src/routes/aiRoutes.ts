import { Router } from 'express';
import * as ai from '../controllers/aiController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { chatMessageSchema } from '../utils/validators';

const router = Router();

router.use(authenticate);

router.post('/insights/generate', ai.generateInsights);
router.get('/insights', ai.getInsights);
router.post('/chat', validate(chatMessageSchema), ai.chat);
router.get('/chat/sessions', ai.getSessions);
router.get('/chat/sessions/:id', ai.getSession);

export default router;
