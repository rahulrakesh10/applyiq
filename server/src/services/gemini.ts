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

export interface ParsedHeaderResult {
  name: string;
  company: string;
  title: string;
  rawText: string;
}

export interface ReferralGenerationResult {
  linkedinMessage: string;
  emailSubject: string;
  emailBody: string;
}

export interface ReferralRefinementResult {
  linkedinMessage: string;
  emailSubject: string;
  emailBody: string;
  aiResponse: string;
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

const getMockParsedHeader = (): ParsedHeaderResult => {
  const mockNames = ['Sarah Jenkins', 'Alex Rivera', 'David Kim', 'Emily Chen'];
  const mockCompanies = ['Stripe', 'Google', 'Vercel', 'Meta'];
  const mockTitles = ['Staff Software Engineer', 'Product Manager', 'Engineering Manager', 'Senior Developer Advocate'];
  
  const rand = Math.floor(Math.random() * mockNames.length);
  return {
    name: mockNames[rand],
    company: mockCompanies[rand],
    title: mockTitles[rand],
    rawText: `LinkedIn Profile Header\nName: ${mockNames[rand]}\nCompany: ${mockCompanies[rand]}\nTitle: ${mockTitles[rand]}\nAbout: Passionate about building modern scalable systems and mentoring engineers.`
  };
};

const getMockReferralMessage = (
  personName: string,
  personCompany: string,
  personTitle: string,
  jobTitle: string,
  outreachType: 'REFERRAL' | 'COFFEE_CHAT',
  tone: 'professional' | 'casual' | 'direct',
  resumeContent?: string
): ReferralGenerationResult => {
  const candidateName = '[Your Name]';
  const rolePlaceholder = jobTitle || 'Software Engineer';
  
  if (outreachType === 'REFERRAL') {
    if (tone === 'casual') {
      return {
        linkedinMessage: `Hi ${personName}! Noticed you're a ${personTitle} at ${personCompany}. I'm applying for the ${rolePlaceholder} role there and love the engineering team's focus. Would you be open to sharing my resume with recruiting or giving a referral? Happy to share more details! Thanks, ${candidateName}.`,
        emailSubject: `Quick question about ${personCompany} - ${rolePlaceholder} role`,
        emailBody: `Hi ${personName},

Hope you're having a great week!

I came across your profile and was really impressed by your background as a ${personTitle} at ${personCompany}. I'm currently looking into the open ${rolePlaceholder} position at ${personCompany} and wanted to reach out.

Given my background (especially with tech like React and Node.js), I feel like I could be a great fit for the team. Would you be open to referring me for the role or passing my resume along to the hiring team?

I know you're super busy, so no worries if you can't, but I'd appreciate any help or advice!

Best,
${candidateName}`
      };
    } else if (tone === 'direct') {
      return {
        linkedinMessage: `Hi ${personName}. I'm applying for the ${rolePlaceholder} position at ${personCompany}. With my software development background, I'm hoping to connect. Would you be open to providing a referral or sharing a brief tip for candidates? Thanks!`,
        emailSubject: `Referral Request: ${rolePlaceholder} position at ${personCompany}`,
        emailBody: `Hi ${personName},

I am writing to ask if you would be open to referring me for the ${rolePlaceholder} position at ${personCompany}.

My background matches the requirements for this position:
- Experience in full-stack development
- Solid fundamentals in software engineering

I have submitted my application online and would appreciate it if you could share my profile internally. Let me know if we can connect briefly or if you need any additional info.

Best regards,
${candidateName}`
      };
    } else {
      // professional
      return {
        linkedinMessage: `Hello ${personName}, I hope this message finds you well. I see you work as a ${personTitle} at ${personCompany}. I am preparing to apply for the ${rolePlaceholder} role and admire ${personCompany}'s culture. Would you be open to a professional connection and potentially referring me? Thank you!`,
        emailSubject: `Inquiry regarding ${rolePlaceholder} role at ${personCompany}`,
        emailBody: `Dear ${personName},

I hope you are having a productive week.

I came across your profile on LinkedIn and was highly inspired by your career path as a ${personTitle} at ${personCompany}. I am currently preparing my application for the ${rolePlaceholder} opportunity on your team.

Given my experience in software engineering, I believe my background aligns well with the requirements. Would you be open to reviewing my resume and providing an internal referral for this position?

I would be extremely grateful for a few minutes of your time to discuss or share any insights.

Sincerely,
${candidateName}`
      };
    }
  } else {
    // COFFEE_CHAT
    if (tone === 'casual') {
      return {
        linkedinMessage: `Hey ${personName}, love your work as a ${personTitle} at ${personCompany}. I'm super interested in the engineering culture there and would love to ask you a couple of questions about it. Do you have 10 mins for a quick virtual coffee sometime next week?`,
        emailSubject: `Virtual coffee chat? / Learning about ${personCompany}`,
        emailBody: `Hi ${personName},

I hope you're doing well!

I was browsing LinkedIn and found your profile. Your work as a ${personTitle} at ${personCompany} caught my eye, especially since I'm looking to join the industry and love what ${personCompany} is building.

I'd love to hear a bit about your journey and what the day-to-day looks like on your team. Would you be open to a quick 10-15 minute virtual coffee chat next week? 

No pressure at all, but would love to connect!

Thanks,
${candidateName}`
      };
    } else if (tone === 'direct') {
      return {
        linkedinMessage: `Hi ${personName}, I'm a developer interested in the ${rolePlaceholder} position at ${personCompany}. I'd love to ask a quick question about the team culture. Do you have 10 minutes for a virtual coffee chat next week?`,
        emailSubject: `Brief Chat: ${personCompany} Engineering Culture`,
        emailBody: `Hi ${personName},

I am interested in the ${rolePlaceholder} role at ${personCompany} and wanted to learn more about the engineering environment.

Would you be open to a brief 10-minute phone call or virtual coffee next week to share your experience working at ${personCompany}? I'd love to ask a couple of quick questions.

Thank you for your time and consideration.

Best,
${candidateName}`
      };
    } else {
      // professional
      return {
        linkedinMessage: `Hello ${personName}, I hope you are well. I am an engineer interested in learning more about the team culture at ${personCompany}. Would you be open to a brief 10-15 minute virtual informational interview next week? Thank you!`,
        emailSubject: `Informational Interview Request - ${personCompany}`,
        emailBody: `Dear ${personName},

I hope this email finds you well.

I recently saw your profile on LinkedIn and wanted to reach out regarding your role as a ${personTitle} at ${personCompany}. As someone seeking to build a career in this field, I have been following ${personCompany}'s growth and developments with great interest.

I would appreciate the opportunity to learn more about your experience and the engineering team's workflows. Would you be open to a brief, 15-minute virtual informational chat sometime next week?

Thank you in advance for your consideration.

Sincerely,
${candidateName}`
      };
    }
  }
};

const getMockRefinedReferral = (
  currentLinkedin: string,
  currentSubject: string,
  currentBody: string,
  userInstruction: string
): ReferralRefinementResult => {
  const instrLower = userInstruction.toLowerCase();
  let linkedinMessage = currentLinkedin;
  let emailSubject = currentSubject;
  let emailBody = currentBody;
  let aiResponse = '';

  if (instrLower.includes('shorter') || instrLower.includes('brief') || instrLower.includes('length')) {
    linkedinMessage = linkedinMessage.substring(0, Math.min(linkedinMessage.length, 140)) + "...";
    emailBody = emailBody.split('\n\n').slice(0, 3).join('\n\n') + '\n\nBest,\n[Your Name]';
    aiResponse = "I have shortened the messages to be much more concise, removing extra introductory filler and focusing directly on the request.";
  } else if (instrLower.includes('casual') || instrLower.includes('friendly') || instrLower.includes('relax')) {
    linkedinMessage = linkedinMessage.replace(/Hello|Dear/, 'Hey').replace('finds you well', 'is going great');
    emailBody = emailBody.replace(/Dear|Dear Mr\/Ms/, 'Hey').replace(/Sincerely|Best regards/, 'Cheers');
    aiResponse = "I have adjusted the tone to be more casual and friendly, replacing formal salutations and signing off with 'Cheers'.";
  } else if (instrLower.includes('formal') || instrLower.includes('professional') || instrLower.includes('polite')) {
    linkedinMessage = linkedinMessage.replace(/Hi|Hey/, 'Hello').replace('Thanks', 'Thank you for your consideration');
    aiResponse = "I upgraded the language to be more formal and added polite phrasing throughout both messages.";
  } else {
    aiResponse = `I've updated the outreach template based on your feedback: "${userInstruction}". Specifically, I tailored the framing of your request to match what you described.`;
  }

  return {
    linkedinMessage,
    emailSubject,
    emailBody,
    aiResponse
  };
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

export const parseLinkedInHeader = async (
  base64Image: string,
  mimeType: string
): Promise<ParsedHeaderResult> => {
  if (isMockMode) {
    console.log('[Gemini Service] Running in Mock Mode for parseLinkedInHeader');
    return getMockParsedHeader();
  }

  const client = getAiClient();
  const prompt = `
    Analyze this LinkedIn profile header image. Extract the following information:
    1. The person's full name.
    2. The company they currently work at. If not clear, try to infer or leave empty.
    3. Their current job title or role.
    4. Any other text, background, or context visible in the image.
    
    Return this as a JSON object matching the requested schema.
  `;

  try {
    const response = await client!.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          inlineData: {
            data: base64Image,
            mimeType: mimeType
          }
        },
        prompt
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            name: { type: 'STRING', description: 'The person\'s full name' },
            company: { type: 'STRING', description: 'The company they currently work at' },
            title: { type: 'STRING', description: 'Their current job title or role' },
            rawText: { type: 'STRING', description: 'Additional details or visible text' }
          },
          required: ['name', 'company', 'title', 'rawText']
        }
      }
    });

    if (!response.text) {
      throw new Error('Empty response from Gemini API');
    }

    return JSON.parse(response.text) as ParsedHeaderResult;
  } catch (error: any) {
    console.error('Gemini parse LinkedIn header error:', error);
    throw new Error(`Failed to parse LinkedIn header: ${error.message}`);
  }
};

export const generateReferralMessage = async (
  personName: string,
  personCompany: string,
  personTitle: string,
  jobTitle: string,
  jobDescription: string,
  outreachType: 'REFERRAL' | 'COFFEE_CHAT',
  tone: 'professional' | 'casual' | 'direct',
  resumeContent?: string
): Promise<ReferralGenerationResult> => {
  if (isMockMode) {
    console.log('[Gemini Service] Running in Mock Mode for generateReferralMessage');
    return getMockReferralMessage(personName, personCompany, personTitle, jobTitle, outreachType, tone, resumeContent);
  }

  const client = getAiClient();
  const goalDescription = outreachType === 'REFERRAL' 
    ? 'asking for a job referral for an open position'
    : 'requesting a brief 10-15 minute virtual coffee chat or informational interview to learn about the company/team culture';

  const prompt = `
    You are an expert career advisor and outreach writer.
    Generate a highly personalized outreach message targeting the following individual:
    - Name: ${personName}
    - Company: ${personCompany}
    - Title: ${personTitle}
    
    Target Job Details:
    - Job Title: ${jobTitle}
    - Job Description:
    """
    ${jobDescription}
    """
    
    Outreach Context:
    - Outreach Goal: ${goalDescription}
    - Tone/Style: ${tone}
    ${resumeContent ? `- Candidate's Resume Background:\n"""\n${resumeContent}\n"""` : ''}

    Generate two versions of the message:
    1. A LinkedIn connection request message (max 300 characters, clear, highly concise, engaging).
    2. A full email or InMail message (with a compelling subject line and body under 150-200 words).

    Rules:
    - Draw connections between the candidate's resume/skills (if provided) and the recipient's role or the job description.
    - Be respectful, high-converting, and low-friction for the recipient.
    - Do not invent experience not mentioned in the resume. If no resume is provided, keep it focused on the candidate's enthusiasm, developer background, and interest in the job.
    - Return the output as a JSON object matching the requested schema.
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
            linkedinMessage: { type: 'STRING', description: 'LinkedIn invite note (strictly under 300 characters)' },
            emailSubject: { type: 'STRING', description: 'Outreach email subject line' },
            emailBody: { type: 'STRING', description: 'Outreach email body content (under 200 words)' }
          },
          required: ['linkedinMessage', 'emailSubject', 'emailBody']
        }
      }
    });

    if (!response.text) {
      throw new Error('Empty response from Gemini API');
    }

    return JSON.parse(response.text) as ReferralGenerationResult;
  } catch (error: any) {
    console.error('Gemini generate referral error:', error);
    throw new Error(`Failed to generate referral outreach: ${error.message}`);
  }
};

export const refineReferralMessage = async (
  personName: string,
  personCompany: string,
  personTitle: string,
  jobTitle: string,
  jobDescription: string,
  outreachType: 'REFERRAL' | 'COFFEE_CHAT',
  tone: 'professional' | 'casual' | 'direct',
  currentLinkedinMessage: string,
  currentEmailSubject: string,
  currentEmailBody: string,
  chatHistory: { role: 'user' | 'model'; text: string; }[],
  userInstruction: string,
  resumeContent?: string
): Promise<ReferralRefinementResult> => {
  if (isMockMode) {
    console.log('[Gemini Service] Running in Mock Mode for refineReferralMessage');
    return getMockRefinedReferral(currentLinkedinMessage, currentEmailSubject, currentEmailBody, userInstruction);
  }

  const client = getAiClient();
  
  const formattedHistory = chatHistory
    .map(h => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.text}`)
    .join('\n');

  const prompt = `
    You are an expert career assistant. You previously generated an outreach request for the following recipient:
    - Name: ${personName}
    - Company: ${personCompany}
    - Title: ${personTitle}
    
    Target Job Details:
    - Job Title: ${jobTitle}
    - Job Description:
    """
    ${jobDescription}
    """
    
    Outreach Context:
    - Outreach Goal: ${outreachType === 'REFERRAL' ? 'Job Referral' : 'Coffee Chat'}
    - Tone/Style: ${tone}
    ${resumeContent ? `- Candidate's Resume:\n"""\n${resumeContent}\n"""` : ''}

    Current messages:
    --- Current LinkedIn Invite Note ---
    ${currentLinkedinMessage}
    
    --- Current Email Subject ---
    ${currentEmailSubject}
    
    --- Current Email Body ---
    ${currentEmailBody}
    
    Chat History:
    """
    ${formattedHistory}
    """

    User's New Instruction/Feedback:
    "${userInstruction}"

    Task:
    1. Refine the LinkedIn Invite Note (must stay strictly under 300 characters).
    2. Refine the Email Subject line.
    3. Refine the Email Body based on the user's feedback.
    4. Provide a supportive, conversational response explaining the adjustments you made, or giving advice on outreach best practices.

    Return the output as a JSON object matching the requested schema.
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
            linkedinMessage: { type: 'STRING', description: 'Updated LinkedIn invite note (under 300 characters)' },
            emailSubject: { type: 'STRING', description: 'Updated email subject line' },
            emailBody: { type: 'STRING', description: 'Updated email body' },
            aiResponse: { type: 'STRING', description: 'A brief explanation of adjustments made or career coaching advice for the chat assistant' }
          },
          required: ['linkedinMessage', 'emailSubject', 'emailBody', 'aiResponse']
        }
      }
    });

    if (!response.text) {
      throw new Error('Empty response from Gemini API');
    }

    return JSON.parse(response.text) as ReferralRefinementResult;
  } catch (error: any) {
    console.error('Gemini refine referral error:', error);
    throw new Error(`Failed to refine outreach message: ${error.message}`);
  }
};
