import { GoogleGenAI } from '@google/genai';

const apiKey = process.env.GEMINI_API_KEY;
const isMockMode = !apiKey || apiKey === 'your_gemini_api_key_here';
const ai = apiKey && apiKey !== 'your_gemini_api_key_here' ? new GoogleGenAI({ apiKey }) : null;

// Helper to check if AI client is configured
const getAiClient = () => {
  if (!ai && !isMockMode) {
    throw new Error('Gemini API key is not configured. Set GEMINI_API_KEY in server/.env');
  }
  return ai;
};

export interface AtsScoreResult {
  score: number;
  skillsMatched: string[];
  skillsMissing: string[];
  recommendations: string;
}

export interface TailoredResumeResult {
  tailoredContent: string;
}

export interface OutreachEmailResult {
  subject: string;
  body: string;
}

// --- MOCK FALLBACK IMPLEMENTATIONS ---
const getMockAtsScore = (resumeContent: string, jobDescription: string): AtsScoreResult => {
  const commonTech = ['React', 'TypeScript', 'Node.js', 'Express', 'Python', 'Java', 'SQL', 'AWS', 'Docker', 'Kubernetes', 'Prisma', 'PostgreSQL', 'HTML', 'CSS', 'JavaScript', 'Git', 'CI/CD'];
  const resumeLower = resumeContent.toLowerCase();
  const jdLower = jobDescription.toLowerCase();

  const skillsMatched = commonTech.filter(tech => resumeLower.includes(tech.toLowerCase()) && jdLower.includes(tech.toLowerCase()));
  const skillsMissing = commonTech.filter(tech => !resumeLower.includes(tech.toLowerCase()) && jdLower.includes(tech.toLowerCase()));

  // If no skills found, give default values
  if (skillsMatched.length === 0 && skillsMissing.length === 0) {
    skillsMatched.push('Web Development', 'Communication');
    skillsMissing.push('System Design', 'Cloud Deployment');
  }

  const score = Math.round(50 + (skillsMatched.length / Math.max(1, skillsMatched.length + skillsMissing.length)) * 40);

  const recommendations = `### ATS Score Recommendations
- **Incorporate Missing Keywords**: Add **${skillsMissing.length > 0 ? skillsMissing.join(', ') : 'more specialized skills'}** to your skills and experience sections to improve semantic matching.
- **Quantify Impact**: Rewrite bullet points using the STAR method (e.g., "Accomplished X, measured by Y, by doing Z").
- **Optimize Formatting**: Keep a clean, single-column layout without complex graphics or tables that might confuse older ATS parsers.`;

  return {
    score,
    skillsMatched,
    skillsMissing,
    recommendations
  };
};

const getMockTailoredResume = (resumeContent: string, jobDescription: string): TailoredResumeResult => {
  const commonTech = ['React', 'TypeScript', 'Node.js', 'Express', 'Python', 'Java', 'SQL', 'AWS', 'Docker', 'Kubernetes', 'Prisma', 'PostgreSQL'];
  const resumeLower = resumeContent.toLowerCase();
  const jdLower = jobDescription.toLowerCase();
  const missing = commonTech.filter(tech => !resumeLower.includes(tech.toLowerCase()) && jdLower.includes(tech.toLowerCase()));

  let tailored = resumeContent;
  const isLatex = resumeContent.includes('\\end{document}');
  
  if (isLatex) {
    const insertIndex = resumeContent.lastIndexOf('\\end{document}');
    let additions = '';
    if (missing.length > 0) {
      additions = `\n% --- AI-Tailored Additions ---\n\\section{Tailored Skills \\& Experience}\n\\begin{itemize}\n  \\item Added proficiency in: ${missing.join(', ')}.\n  \\item Integrated ${missing.slice(0, 2).join(' and ')} to improve system reliability and automate workflows.\n\\end{itemize}\n\n`;
    } else {
      additions = `\n% --- AI-Tailored Additions ---\n\\section{Tailored Experience}\n\\begin{itemize}\n  \\item Reframed achievements to emphasize alignment with key requirements in the job description.\n\\end{itemize}\n\n`;
    }
    tailored = resumeContent.substring(0, insertIndex) + additions + resumeContent.substring(insertIndex);
  } else {
    // Plain text / Markdown
    if (missing.length > 0) {
      tailored += `\n\n[Tailored Additions]\nSkills: Added proficiency in ${missing.join(', ')}.\n- Integrated ${missing.slice(0, 2).join(' and ')} to improve system reliability and automate workflows based on the target job requirements.`;
    } else {
      tailored += `\n\n[Tailored Additions]\n- Reframed achievements to emphasize alignment with key requirements in the job description.`;
    }
  }

  return {
    tailoredContent: tailored
  };
};

const getMockOutreachEmail = (
  resumeContent: string,
  jobDescription: string,
  companyName: string,
  templateType: 'COLD_OUTREACH' | 'FOLLOW_UP' | 'NETWORKING',
  customCues?: string
): OutreachEmailResult => {
  const nameMatch = resumeContent.match(/([A-Z][a-z]+ [A-Z][a-z]+)/);
  const candidateName = nameMatch ? nameMatch[1] : '[Your Name]';

  if (templateType === 'COLD_OUTREACH') {
    return {
      subject: `Application for Open Role at ${companyName} - ${candidateName}`,
      body: `Hi Hiring Team,

I recently applied for a position at ${companyName} and wanted to reach out to express my enthusiasm for the role. With my background in software development and technical problem solving, I am confident I can add significant value to your team.

I have attached my tailored resume for your convenience. I would love the opportunity to discuss how my skills align with your current needs.

Best regards,
${candidateName}`
    };
  } else if (templateType === 'FOLLOW_UP') {
    return {
      subject: `Follow Up: Job Application status at ${companyName} - ${candidateName}`,
      body: `Hi Team,

I hope you are having a great week. I'm following up on my application for the software engineer position at ${companyName}.

I remain very interested in the opportunity and believe my skill set aligns well with your team's objectives. Please let me know if you need any additional information or references from my end.

Best regards,
${candidateName}`
    };
  } else {
    return {
      subject: `Networking / Informational Interview Request - ${candidateName}`,
      body: `Hi there,

I came across your profile and noticed your impressive work at ${companyName}. As someone who is passionate about modern web technologies and software engineering, I would love to learn more about your experience and the engineering culture at ${companyName}.

Would you be open to a brief 10-minute virtual coffee chat sometime next week?

Best regards,
${candidateName}`
    };
  }
};

// --- API ACTIONS ---
export const scoreATS = async (resumeContent: string, jobDescription: string): Promise<AtsScoreResult> => {
  if (isMockMode) {
    console.log('[Gemini Service] Running in Mock Mode for scoreATS');
    return getMockAtsScore(resumeContent, jobDescription);
  }

  const client = getAiClient();
  
  const prompt = `
    Analyze the following resume and job description. Evaluate how well the resume matches the job requirements.
    Provide an ATS match score (0 to 100), a list of matched skills/keywords, a list of missing skills/keywords, and actionable recommendations to improve the resume for this position.
    
    Resume:
    """
    ${resumeContent}
    """
    
    Job Description:
    """
    ${jobDescription}
    """
  `;

  try {
    const response = await client!.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            score: { type: 'INTEGER', description: 'ATS match score between 0 and 100' },
            skillsMatched: { 
              type: 'ARRAY', 
              items: { type: 'STRING' }, 
              description: 'Key skills and technologies present in the resume that match the job description' 
            },
            skillsMissing: { 
              type: 'ARRAY', 
              items: { type: 'STRING' }, 
              description: 'Key skills, technologies, or requirements from the job description that are missing from the resume' 
            },
            recommendations: { type: 'STRING', description: 'Detailed bulleted recommendations on how to tailor this resume' }
          },
          required: ['score', 'skillsMatched', 'skillsMissing', 'recommendations']
        }
      }
    });

    if (!response.text) {
      throw new Error('Empty response from Gemini API');
    }

    return JSON.parse(response.text) as AtsScoreResult;
  } catch (error: any) {
    console.error('Gemini ATS score error:', error);
    throw new Error(`Failed to calculate ATS score: ${error.message}`);
  }
};

export const tailorResume = async (resumeContent: string, jobDescription: string): Promise<TailoredResumeResult> => {
  if (isMockMode) {
    console.log('[Gemini Service] Running in Mock Mode for tailorResume');
    return getMockTailoredResume(resumeContent, jobDescription);
  }

  const client = getAiClient();

  const prompt = `
    You are an expert resume writer. Rewrite the provided resume to align it with the job description.
    Focus on incorporating missing keywords, matching relevant skills, and restructuring bullet points to highlight experiences that map directly to the job requirements.
    Maintain strict honesty—do not invent jobs or credentials. Modify phrasing, highlight existing transferable skills, and structure the content professionally.
    
    CRITICAL LATEX RULE:
    If the input resume is in LaTeX format (e.g., contains standard LaTeX markup like \\begin{document}, \\section, etc.), you MUST output the tailored resume as valid, compile-ready LaTeX code, preserving the LaTeX structure, packages, and formatting. Do not output markdown code blocks wrapping the LaTeX; just output the clean tailored LaTeX text.
    
    Resume:
    """
    ${resumeContent}
    """
    
    Job Description:
    """
    ${jobDescription}
    """
  `;

  try {
    const response = await client!.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            tailoredContent: { type: 'STRING', description: 'The complete rewritten, tailored resume text in plain text, markdown, or LaTeX format matching the input format' }
          },
          required: ['tailoredContent']
        }
      }
    });

    if (!response.text) {
      throw new Error('Empty response from Gemini API');
    }

    return JSON.parse(response.text) as TailoredResumeResult;
  } catch (error: any) {
    console.error('Gemini resume tailor error:', error);
    throw new Error(`Failed to tailor resume: ${error.message}`);
  }
};

export const generateOutreachEmail = async (
  resumeContent: string,
  jobDescription: string,
  companyName: string,
  templateType: 'COLD_OUTREACH' | 'FOLLOW_UP' | 'NETWORKING',
  customCues?: string
): Promise<OutreachEmailResult> => {
  if (isMockMode) {
    console.log('[Gemini Service] Running in Mock Mode for generateOutreachEmail');
    return getMockOutreachEmail(resumeContent, jobDescription, companyName, templateType, customCues);
  }

  const client = getAiClient();

  const templateContexts = {
    COLD_OUTREACH: 'A professional and compelling cold outreach email to a hiring manager or recruiter showing interest in a specific role and briefly introducing yourself.',
    FOLLOW_UP: 'A polite follow-up email after applying for a job, expressing continued interest, showing how your skills match, and asking about next steps.',
    NETWORKING: 'A low-pressure networking email to an employee/peer in the same company/field, requesting a brief informational interview or coffee chat to learn more about the team.'
  };

  const prompt = `
    You are an AI assistant designed to draft high-converting job search outreach emails.
    Draft a personalized outreach email based on the following:
    - Email Goal: ${templateContexts[templateType]}
    - Company: ${companyName}
    - Resume details:
    """
    ${resumeContent}
    """
    - Job Description (if applicable):
    """
    ${jobDescription}
    """
    ${customCues ? `- User Custom Instructions: "${customCues}"` : ''}

    Rules:
    1. Write a compelling, concise subject line.
    2. Write a professional, personalized body that is under 150-200 words.
    3. Use placeholders like [Your Name], [Contact Info] where appropriate, but try to prefill as much as possible from the resume details if they are obvious.
  `;

  try {
    const response = await client!.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            subject: { type: 'STRING', description: 'The email subject line' },
            body: { type: 'STRING', description: 'The complete email body content' }
          },
          required: ['subject', 'body']
        }
      }
    });

    if (!response.text) {
      throw new Error('Empty response from Gemini API');
    }

    return JSON.parse(response.text) as OutreachEmailResult;
  } catch (error: any) {
    console.error('Gemini email generator error:', error);
    throw new Error(`Failed to generate outreach email: ${error.message}`);
  }
};
