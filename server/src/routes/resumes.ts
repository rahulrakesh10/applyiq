import { Router } from 'express';
import { createResume, getResumes, getResumeById, deleteResume } from '../controllers/resumes';
import authenticateJWT from '../middleware/auth';

const router = Router();

// Apply auth middleware to all resume routes
router.use(authenticateJWT);

router.post('/', createResume);
router.get('/', getResumes);
router.get('/:id', getResumeById);
router.delete('/:id', deleteResume);

export default router;
