import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import prisma from '../config/db';
import { generateOutreachEmail } from '../services/gemini';
import { EmailTemplateType } from '@prisma/client';

export const generateEmail = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { applicationId, resumeId, templateType, recipientName, recipientEmail, customCues } = req.body;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    if (!templateType || !Object.values(EmailTemplateType).includes(templateType as EmailTemplateType)) {
      return res.status(400).json({ error: 'Valid templateType is required' });
    }

    let selectedResumeId = resumeId;
    let jobDescription = '';
    let companyName = 'Target Company';

    // If applicationId is provided, load its context
    if (applicationId) {
      const application = await prisma.application.findFirst({
        where: { id: applicationId, userId },
        include: { resume: true }
      });

      if (!application) {
        return res.status(404).json({ error: 'Job application not found or unauthorized' });
      }

      companyName = application.companyName;
      jobDescription = application.jobDescription || '';
      if (!selectedResumeId) {
        selectedResumeId = application.resumeId;
      }
    }

    if (!selectedResumeId) {
      return res.status(400).json({ error: 'A resume ID is required to generate outreach email' });
    }

    const resume = await prisma.resume.findFirst({
      where: { id: selectedResumeId, userId }
    });

    if (!resume) {
      return res.status(400).json({ error: 'Invalid resume ID or unauthorized' });
    }

    // Call Gemini to generate email
    const generated = await generateOutreachEmail(
      resume.content,
      jobDescription,
      companyName,
      templateType as EmailTemplateType,
      customCues
    );

    // Save email record to database
    const email = await prisma.email.create({
      data: {
        userId,
        applicationId: applicationId || null,
        templateType: templateType as EmailTemplateType,
        recipientName: recipientName || null,
        recipientEmail: recipientEmail || null,
        subject: generated.subject,
        body: generated.body
      }
    });

    return res.status(201).json(email);
  } catch (error: any) {
    console.error('Generate email controller error:', error);
    return res.status(500).json({ error: error.message || 'Internal server error while generating email' });
  }
};

export const getEmails = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    const emails = await prisma.email.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        application: {
          select: {
            id: true,
            companyName: true,
            jobTitle: true
          }
        }
      }
    });

    return res.status(200).json(emails);
  } catch (error: any) {
    console.error('Get emails error:', error);
    return res.status(500).json({ error: 'Internal server error while fetching emails' });
  }
};

export const getEmailById = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    const email = await prisma.email.findFirst({
      where: { id, userId },
      include: {
        application: true
      }
    });

    if (!email) {
      return res.status(404).json({ error: 'Email not found or unauthorized' });
    }

    return res.status(200).json(email);
  } catch (error: any) {
    console.error('Get email error:', error);
    return res.status(500).json({ error: 'Internal server error while fetching email' });
  }
};

export const deleteEmail = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    const email = await prisma.email.findFirst({
      where: { id, userId }
    });

    if (!email) {
      return res.status(404).json({ error: 'Email not found or unauthorized' });
    }

    await prisma.email.delete({
      where: { id }
    });

    return res.status(200).json({ message: 'Email deleted successfully' });
  } catch (error: any) {
    console.error('Delete email error:', error);
    return res.status(500).json({ error: 'Internal server error while deleting email' });
  }
};
