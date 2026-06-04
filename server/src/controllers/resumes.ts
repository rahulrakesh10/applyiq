import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import prisma from '../config/db';

export const createResume = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { title, content } = req.body;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }

    const resume = await prisma.resume.create({
      data: {
        title,
        content,
        userId
      }
    });

    return res.status(201).json(resume);
  } catch (error: any) {
    console.error('Create resume error:', error);
    return res.status(500).json({ error: 'Internal server error while creating resume' });
  }
};

export const getResumes = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    const resumes = await prisma.resume.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    });

    return res.status(200).json(resumes);
  } catch (error: any) {
    console.error('Get resumes error:', error);
    return res.status(500).json({ error: 'Internal server error while fetching resumes' });
  }
};

export const getResumeById = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    const resume = await prisma.resume.findFirst({
      where: { id, userId }
    });

    if (!resume) {
      return res.status(404).json({ error: 'Resume not found' });
    }

    return res.status(200).json(resume);
  } catch (error: any) {
    console.error('Get resume by ID error:', error);
    return res.status(500).json({ error: 'Internal server error while fetching resume' });
  }
};

export const deleteResume = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized: User ID missing' });
    }

    const resume = await prisma.resume.findFirst({
      where: { id, userId }
    });

    if (!resume) {
      return res.status(404).json({ error: 'Resume not found or unauthorized' });
    }

    await prisma.resume.delete({
      where: { id }
    });

    return res.status(200).json({ message: 'Resume deleted successfully' });
  } catch (error: any) {
    console.error('Delete resume error:', error);
    return res.status(500).json({ error: 'Internal server error while deleting resume' });
  }
};
