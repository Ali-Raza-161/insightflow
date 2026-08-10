import { Router } from 'express';
import * as admin from '../controllers/adminController';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createUserSchema, updateUserSchema } from '../utils/validators';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/users', admin.listUsers);
router.post('/users', validate(createUserSchema), admin.createUser);
router.patch('/users/:id', validate(updateUserSchema), admin.updateUser);
router.delete('/users/:id', admin.deleteUser);
router.get('/activity', admin.getActivity);
router.get('/datasets', admin.getDatasets);
router.get('/usage', admin.getUsage);

export default router;
