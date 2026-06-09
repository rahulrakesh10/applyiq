import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import prisma from '../config/db';
import { generateOutreachEmail, parseLinkedInHeader, generateReferralMessage, refineReferralMessage } from '../services/gemini';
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

export const createCustomEmail = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { subject, body, recipientName, templateType } = req.body;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    if (!subject || !body) {
      return res.status(400).json({ error: 'Subject and body are required' });
    }

    const email = await prisma.email.create({
      data: {
        userId,
        subject,
        body,
        recipientName: recipientName || null,
        templateType: templateType || 'NETWORKING'
      }
    });

    return res.status(201).json(email);
  } catch (error: any) {
    console.error('Create custom email error:', error);
    return res.status(500).json({ error: 'Internal server error while creating custom email' });
  }
};

export const handleParseHeader = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    const { image } = req.body;
    if (!image) {
      return res.status(400).json({ error: 'Screenshot image is required' });
    }

    let base64Data = image;
    let mimeType = 'image/png';

    if (image.includes(';base64,')) {
      const parts = image.split(';base64,');
      base64Data = parts[1];
      mimeType = parts[0].split(':')[1] || 'image/png';
    }

    const result = await parseLinkedInHeader(base64Data, mimeType);
    return res.status(200).json(result);
  } catch (error: any) {
    console.error('Parse LinkedIn header error:', error);
    return res.status(500).json({ error: error.message || 'Failed to parse LinkedIn header screenshot' });
  }
};

export const handleGenerateReferral = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    const { 
      personName, 
      personCompany, 
      personTitle, 
      jobTitle, 
      jobDescription, 
      outreachType, 
      tone, 
      resumeId 
    } = req.body;

    if (!personName || !personCompany || !jobDescription) {
      return res.status(400).json({ error: 'Person Name, Company Name, and Job Description are required' });
    }

    let resumeContent = undefined;
    if (resumeId) {
      const resume = await prisma.resume.findFirst({
        where: { id: resumeId, userId }
      });
      if (resume) {
        resumeContent = resume.content;
      }
    }

    const result = await generateReferralMessage(
      personName,
      personCompany,
      personTitle || '',
      jobTitle || '',
      jobDescription,
      outreachType || 'REFERRAL',
      tone || 'professional',
      resumeContent
    );

    return res.status(200).json(result);
  } catch (error: any) {
    console.error('Generate referral outreach error:', error);
    return res.status(500).json({ error: error.message || 'Failed to generate referral outreach' });
  }
};

export const handleRefineReferral = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    const { 
      personName, 
      personCompany, 
      personTitle, 
      jobTitle, 
      jobDescription, 
      outreachType, 
      tone, 
      currentLinkedinMessage,
      currentEmailSubject,
      currentEmailBody,
      chatHistory,
      userInstruction,
      resumeId 
    } = req.body;

    if (!userInstruction) {
      return res.status(400).json({ error: 'User instruction is required to refine message' });
    }

    let resumeContent = undefined;
    if (resumeId) {
      const resume = await prisma.resume.findFirst({
        where: { id: resumeId, userId }
      });
      if (resume) {
        resumeContent = resume.content;
      }
    }

    const result = await refineReferralMessage(
      personName || 'Recipient',
      personCompany || 'Target Company',
      personTitle || '',
      jobTitle || '',
      jobDescription || '',
      outreachType || 'REFERRAL',
      tone || 'professional',
      currentLinkedinMessage || '',
      currentEmailSubject || '',
      currentEmailBody || '',
      chatHistory || [],
      userInstruction,
      resumeContent
    );

    return res.status(200).json(result);
  } catch (error: any) {
    console.error('Refine referral outreach error:', error);
    return res.status(500).json({ error: error.message || 'Failed to refine outreach message' });
  }
};
