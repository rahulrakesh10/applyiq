import { Router } from 'express';
import { 
  generateEmail, 
  getEmails, 
  getEmailById, 
  deleteEmail,
  handleParseHeader,
  handleGenerateReferral,
  handleRefineReferral,
  createCustomEmail
} from '../controllers/emails';
import authenticateJWT from '../middleware/auth';

const router = Router();

// Apply auth middleware to all email routes
router.use(authenticateJWT);

router.post('/generate', generateEmail);
router.get('/', getEmails);
router.post('/parse-header', handleParseHeader);
router.post('/generate-referral', handleGenerateReferral);
router.post('/refine-referral', handleRefineReferral);
router.post('/', createCustomEmail);
router.get('/:id', getEmailById);
router.delete('/:id', deleteEmail);

export default router;
