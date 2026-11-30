import { Router } from 'express';
import { analyticsController } from '../controllers/analytics.controller';
import { authenticate } from '../middleware/auth';

const router: Router = Router();

router.get('/dashboard', authenticate, (req, res, next) => analyticsController.getDashboardStats(req, res, next));
router.get('/trends', authenticate, (req, res, next) => analyticsController.getTrends(req, res, next));
router.get('/ablation', authenticate, (req, res, next) => analyticsController.getAblation(req, res, next));
router.post('/ablation/run', authenticate, (req, res, next) => analyticsController.runAblation(req, res, next));

export default router;
