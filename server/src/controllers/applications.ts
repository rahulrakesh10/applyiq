import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import prisma from '../config/db';
import { scoreATS, tailorResume } from '../services/gemini';
import { ApplicationStatus } from '@prisma/client';

export const createApplication = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { companyName, jobTitle, jobDescription, status, resumeId } = req.body;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    if (!companyName || !jobTitle) {
      return res.status(400).json({ error: 'Company name and job title are required' });
    }

    // Verify application status is valid
    let appStatus: ApplicationStatus = 'WISHLIST';
    if (status && Object.values(ApplicationStatus).includes(status as ApplicationStatus)) {
      appStatus = status as ApplicationStatus;
    }

    // Verify resume belongs to user if provided
    if (resumeId) {
      const resume = await prisma.resume.findFirst({
        where: { id: resumeId, userId }
      });
      if (!resume) {
        return res.status(400).json({ error: 'Invalid resume ID or unauthorized' });
      }
    }

    const application = await prisma.application.create({
      data: {
        userId,
        companyName,
        jobTitle,
        jobDescription,
        status: appStatus,
        resumeId: resumeId || null
      },
      include: {
        resume: {
          select: {
            id: true,
            title: true
          }
        }
      }
    });

    return res.status(201).json(application);
  } catch (error: any) {
    console.error('Create application error:', error);
    return res.status(500).json({ error: 'Internal server error while creating application' });
  }
};

export const getApplications = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    const applications = await prisma.application.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        resume: {
          select: {
            id: true,
            title: true
          }
        },
        atsAnalyses: {
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      }
    });

    return res.status(200).json(applications);
  } catch (error: any) {
    console.error('Get applications error:', error);
    return res.status(500).json({ error: 'Internal server error while fetching applications' });
  }
};

export const getApplicationById = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    const application = await prisma.application.findFirst({
      where: { id, userId },
      include: {
        resume: true,
        atsAnalyses: {
          orderBy: { createdAt: 'desc' }
        },
        emails: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }

    return res.status(200).json(application);
  } catch (error: any) {
    console.error('Get application error:', error);
    return res.status(500).json({ error: 'Internal server error while fetching application' });
  }
};

export const updateApplicationStatus = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { id } = req.params;
    const { status, resumeId } = req.body;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    const application = await prisma.application.findFirst({
      where: { id, userId }
    });

    if (!application) {
      return res.status(404).json({ error: 'Application not found or unauthorized' });
    }

    const updateData: any = {};
    if (status && Object.values(ApplicationStatus).includes(status as ApplicationStatus)) {
      updateData.status = status as ApplicationStatus;
    }

    if (resumeId !== undefined) {
      if (resumeId) {
        // Verify resume belongs to user
        const resume = await prisma.resume.findFirst({
          where: { id: resumeId, userId }
        });
        if (!resume) {
          return res.status(400).json({ error: 'Invalid resume ID or unauthorized' });
        }
        updateData.resumeId = resumeId;
      } else {
        updateData.resumeId = null;
      }
    }

    const updatedApplication = await prisma.application.update({
      where: { id },
      data: updateData,
      include: {
        resume: {
          select: {
            id: true,
            title: true
          }
        }
      }
    });

    return res.status(200).json(updatedApplication);
  } catch (error: any) {
    console.error('Update application error:', error);
    return res.status(500).json({ error: 'Internal server error while updating application' });
  }
};

export const deleteApplication = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    const application = await prisma.application.findFirst({
      where: { id, userId }
    });

    if (!application) {
      return res.status(404).json({ error: 'Application not found or unauthorized' });
    }

    await prisma.application.delete({
      where: { id }
    });

    return res.status(200).json({ message: 'Application deleted successfully' });
  } catch (error: any) {
    console.error('Delete application error:', error);
    return res.status(500).json({ error: 'Internal server error while deleting application' });
  }
};

export const scoreApplicationATS = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { id } = req.params;
    const { resumeId } = req.body;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    const application = await prisma.application.findFirst({
      where: { id, userId },
      include: { resume: true }
    });

    if (!application) {
      return res.status(404).json({ error: 'Application not found or unauthorized' });
    }

    // Determine which resume to score
    let selectedResumeId = resumeId || application.resumeId;
    if (!selectedResumeId) {
      return res.status(400).json({ error: 'No resume linked to application. Please provide a resumeId' });
    }

    const resume = await prisma.resume.findFirst({
      where: { id: selectedResumeId, userId }
    });

    if (!resume) {
      return res.status(400).json({ error: 'Invalid resume ID or unauthorized' });
    }

    // If application description is empty, score is trivial or invalid
    if (!application.jobDescription) {
      return res.status(400).json({ error: 'Job description is required for ATS scoring' });
    }

    // Call Gemini
    const analysisResult = await scoreATS(resume.content, application.jobDescription);

    // Save to Database
    const atsAnalysis = await prisma.atsAnalysis.create({
      data: {
        applicationId: id,
        resumeId: resume.id,
        score: analysisResult.score,
        feedback: JSON.stringify({
          skillsMatched: analysisResult.skillsMatched,
          skillsMissing: analysisResult.skillsMissing,
          recommendations: analysisResult.recommendations
        })
      }
    });

    // Update application to link this resume if not already linked
    if (application.resumeId !== resume.id) {
      await prisma.application.update({
        where: { id },
        data: { resumeId: resume.id }
      });
    }

    return res.status(200).json(atsAnalysis);
  } catch (error: any) {
    console.error('Score ATS error:', error);
    return res.status(500).json({ error: error.message || 'Internal server error while analyzing resume' });
  }
};

export const tailorApplicationResume = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { id } = req.params;
    const { resumeId } = req.body;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    const application = await prisma.application.findFirst({
      where: { id, userId },
      include: { resume: true }
    });

    if (!application) {
      return res.status(404).json({ error: 'Application not found or unauthorized' });
    }

    let selectedResumeId = resumeId || application.resumeId;
    if (!selectedResumeId) {
      return res.status(400).json({ error: 'No resume linked to application. Please provide a resumeId' });
    }

    const resume = await prisma.resume.findFirst({
      where: { id: selectedResumeId, userId }
    });

    if (!resume) {
      return res.status(400).json({ error: 'Invalid resume ID or unauthorized' });
    }

    if (!application.jobDescription) {
      return res.status(400).json({ error: 'Job description is required for resume tailoring' });
    }

    // Call Gemini
    const tailorResult = await tailorResume(resume.content, application.jobDescription);

    // Save/Update the tailored content in the latest analysis or create a new entry with high match score estimate
    // Find the latest analysis for this application & resume
    const latestAnalysis = await prisma.atsAnalysis.findFirst({
      where: { applicationId: id, resumeId: resume.id },
      orderBy: { createdAt: 'desc' }
    });

    if (latestAnalysis) {
      const updatedAnalysis = await prisma.atsAnalysis.update({
        where: { id: latestAnalysis.id },
        data: { tailoredResumeContent: tailorResult.tailoredContent }
      });
      return res.status(200).json(updatedAnalysis);
    } else {
      // Create an analysis record with 0 score (needs re-evaluation) but tailored content
      const newAnalysis = await prisma.atsAnalysis.create({
        data: {
          applicationId: id,
          resumeId: resume.id,
          score: 0,
          feedback: JSON.stringify({
            skillsMatched: [],
            skillsMissing: [],
            recommendations: 'Click Score ATS to evaluate this tailored resume'
          }),
          tailoredResumeContent: tailorResult.tailoredContent
        }
      });
      return res.status(200).json(newAnalysis);
    }
  } catch (error: any) {
    console.error('Tailor resume error:', error);
    return res.status(500).json({ error: error.message || 'Internal server error while tailoring resume' });
  }
};

export const quickScanATS = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { resumeId, resumeContent, jobDescription } = req.body;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    if (!jobDescription) {
      return res.status(400).json({ error: 'Job description is required' });
    }

    let contentToScan = '';
    if (resumeId) {
      const resume = await prisma.resume.findFirst({
        where: { id: resumeId, userId }
      });
      if (!resume) {
        return res.status(400).json({ error: 'Invalid resume ID or unauthorized' });
      }
      contentToScan = resume.content;
    } else if (resumeContent) {
      contentToScan = resumeContent;
    } else {
      return res.status(400).json({ error: 'Please provide either a resumeId or raw resumeContent' });
    }

    // Call Gemini ATS scoring service
    const analysisResult = await scoreATS(contentToScan, jobDescription);

    return res.status(200).json(analysisResult);
  } catch (error: any) {
    console.error('Quick Scan error:', error);
    return res.status(500).json({ error: error.message || 'Internal server error during Quick Scan' });
  }
};

