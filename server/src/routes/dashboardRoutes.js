import express from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  getCases,
  submitExpertReply,
  triggerFollowUpBatch,
} from '../controllers/expertController.js';
import {
  getExpensesLedger,
  getFarmerHistory,
  getFarmersDirectory,
  getOutbreaks,
  getOverviewStats,
  sendOutbreakAlert,
} from '../controllers/analyticsController.js';

const router = express.Router();

router.use(requireAuth);

router.get('/overview', getOverviewStats);
router.get('/cases', getCases);
router.post('/cases/:id/expert-reply', submitExpertReply);
router.post('/followups/trigger', triggerFollowUpBatch);
router.get('/outbreaks', getOutbreaks);
router.post('/outbreaks/alert', sendOutbreakAlert);
router.get('/farmers', getFarmersDirectory);
router.get('/farmers/:id/history', getFarmerHistory);
router.get('/expenses', getExpensesLedger);

export default router;
