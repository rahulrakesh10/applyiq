import { Router } from 'express';
import {
  createApplication,
  getApplications,
  getApplicationById,
  updateApplicationStatus,
  deleteApplication,
  scoreApplicationATS,
  tailorApplicationResume
} from '../controllers/applications';
import authenticateJWT from '../middleware/auth';

const router = Router();

// Apply auth middleware to all applications routes
router.use(authenticateJWT);

router.post('/', createApplication);
router.get('/', getApplications);
router.get('/:id', getApplicationById);
router.patch('/:id', updateApplicationStatus);
router.delete('/:id', deleteApplication);

router.post('/:id/ats-score', scoreApplicationATS);
router.post('/:id/tailor', tailorApplicationResume);

export default router;
