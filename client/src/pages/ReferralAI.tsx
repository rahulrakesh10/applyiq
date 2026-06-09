import React, { useState, useRef, useEffect } from 'react';
import { apiRequest } from '../utils/api';

interface ReferralAIProps {
  resumes: any[];
}

interface MessageHistory {
  role: 'user' | 'model';
  text: string;
}

export const ReferralAI: React.FC<ReferralAIProps> = ({ resumes }) => {
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Recipient Profile State
  const [personName, setPersonName] = useState('');
  const [personCompany, setPersonCompany] = useState('');
  const [personTitle, setPersonTitle] = useState('');
  const [additionalContext, setAdditionalContext] = useState('');
  const [isParsingHeader, setIsParsingHeader] = useState(false);
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Step 2: Job Details State
  const [jobTitle, setJobTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');

  // Step 3: Outreach Choices State
  const [outreachType, setOutreachType] = useState<'REFERRAL' | 'COFFEE_CHAT'>('REFERRAL');
  const [tone, setTone] = useState<'professional' | 'casual' | 'direct'>('professional');
  const [selectedResumeId, setSelectedResumeId] = useState('');

  // Step 4: Output and Chat State
  const [isGenerating, setIsGenerating] = useState(false);
  const [linkedinMessage, setLinkedinMessage] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState<MessageHistory[]>([]);
  const [isRefining, setIsRefining] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  
  // Feedback copy status
  const [copiedField, setCopiedField] = useState<'linkedin' | 'email' | null>(null);

  // Load sample job description helper
  const handleLoadSampleJD = () => {
    setJobTitle('Software Engineer (L4)');
    setJobDescription(`Stripe is looking for a Software Engineer to join our core API team.

Responsibilities:
- Build and maintain high-throughput, low-latency APIs.
- Write clean, compile-ready TypeScript/Node.js backend applications.
- Design database architectures and manage migrations.
- Collaborate with frontend teams to deliver premium, glassmorphism UIs.

Qualifications:
- 3+ years experience with TypeScript/Node.js.
- Strong SQL / database management skills (PostgreSQL preferred).
- Excellent team communication and collaborative mindset.`);
  };

  // Image upload handling
  const handleImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (PNG, JPG).');
      return;
    }
    setError(null);
    setIsParsingHeader(true);

    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64Image = e.target?.result as string;
      setScreenshotPreview(base64Image);

      try {
        const data = await apiRequest('/emails/parse-header', {
          method: 'POST',
          body: JSON.stringify({ image: base64Image })
        });
        
        if (data.name) setPersonName(data.name);
        if (data.company) setPersonCompany(data.company);
        if (data.title) setPersonTitle(data.title);
        if (data.rawText && !additionalContext) {
          setAdditionalContext(`Extracted LinkedIn Details:\n${data.rawText.substring(0, 150)}...`);
        }
      } catch (err: any) {
        console.error(err);
        setError('Failed to extract information from the screenshot. Please fill it manually.');
      } finally {
        setIsParsingHeader(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleImageFile(e.target.files[0]);
    }
  };

  // Clipboard copying
  const handleCopy = (text: string, field: 'linkedin' | 'email') => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Generate Referral Outreach
  const handleGenerate = async () => {
    setError(null);
    setIsGenerating(true);
    setChatHistory([]); // reset history on new generation
    
    try {
      const response = await apiRequest('/emails/generate-referral', {
        method: 'POST',
        body: JSON.stringify({
          personName,
          personCompany,
          personTitle,
          jobTitle,
          jobDescription,
          outreachType,
          tone,
          resumeId: selectedResumeId || null
        })
      });

      setLinkedinMessage(response.linkedinMessage);
      setEmailSubject(response.emailSubject);
      setEmailBody(response.emailBody);
      setCurrentStep(4);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to curate referral message. Please check API config.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Refine messages via Chat
  const handleSendMessage = async (instructionText?: string) => {
    const message = instructionText || chatInput;
    if (!message.trim()) return;

    setError(null);
    setIsRefining(true);
    setChatInput('');

    // Append user query to chat history preview
    const updatedHistory: MessageHistory[] = [...chatHistory, { role: 'user', text: message }];
    setChatHistory(updatedHistory);

    try {
      const response = await apiRequest('/emails/refine-referral', {
        method: 'POST',
        body: JSON.stringify({
          personName,
          personCompany,
          personTitle,
          jobTitle,
          jobDescription,
          outreachType,
          tone,
          currentLinkedinMessage: linkedinMessage,
          currentEmailSubject: emailSubject,
          currentEmailBody: emailBody,
          chatHistory: chatHistory,
          userInstruction: message,
          resumeId: selectedResumeId || null
        })
      });

      setLinkedinMessage(response.linkedinMessage);
      setEmailSubject(response.emailSubject);
      setEmailBody(response.emailBody);
      setChatHistory([...updatedHistory, { role: 'model', text: response.aiResponse }]);
    } catch (err: any) {
      console.error(err);
      setError('Failed to refine outreach message. Please try again.');
    } finally {
      setIsRefining(false);
    }
  };

  // Save to Outreach database history
  const handleSaveOutreach = async () => {
    try {
      setSaveStatus('Saving...');
      await apiRequest('/emails', {
        method: 'POST',
        body: JSON.stringify({
          subject: emailSubject || `Referral outreach targeting ${personName}`,
          body: emailBody || linkedinMessage,
          recipientName: personName,
          templateType: outreachType === 'REFERRAL' ? 'COLD_OUTREACH' : 'NETWORKING'
        })
      });
      setSaveStatus('Saved successfully!');
      setTimeout(() => setSaveStatus(null), 3000);
    } catch (err: any) {
      console.error(err);
      setSaveStatus('Failed to save to database history.');
      setTimeout(() => setSaveStatus(null), 3000);
    }
  };

  // Setup paste listener on step 1 to capture screenshots directly
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (currentStep !== 1) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const blob = items[i].getAsFile();
          if (blob) {
            handleImageFile(blob);
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('paste', handlePaste);
    };
  }, [currentStep, additionalContext]);

  return (
    <div className="animate-fade-in" style={styles.container}>
      <div style={styles.pageHeader}>
        <h1 style={styles.titleText}>Outreach & Referral AI</h1>
        <p>Analyze a LinkedIn profile screenshot, add the job description, and let Gemini generate a high-converting intro note or email.</p>
      </div>

      {/* Stepper Header */}
      <div style={styles.stepperContainer}>
        {[
          { num: 1, label: 'Recipient Profile' },
          { num: 2, label: 'Job Details' },
          { num: 3, label: 'Outreach Context' },
          { num: 4, label: 'Curated Messages' }
        ].map((step) => (
          <div 
            key={step.num} 
            style={{
              ...styles.stepIndicator,
              borderBottomColor: currentStep >= step.num ? 'var(--primary)' : 'rgba(255, 255, 255, 0.05)',
              color: currentStep >= step.num ? '#ffffff' : 'var(--text-muted)'
            }}
            onClick={() => step.num < currentStep && setCurrentStep(step.num)}
          >
            <span style={{ 
              ...styles.stepNumber, 
              background: currentStep >= step.num ? 'var(--primary)' : 'rgba(255, 255, 255, 0.05)' 
            }}>
              {step.num}
            </span>
            <span style={styles.stepLabel}>{step.label}</span>
          </div>
        ))}
      </div>

      {error && <div className="glass-panel" style={styles.errorBanner}>{error}</div>}

      <div style={styles.cardWrapper}>
        {/* Step 1: Recipient Profile */}
        {currentStep === 1 && (
          <div className="glass-panel animate-fade-in" style={styles.stepCard}>
            <h2 style={styles.cardTitle}>Who are you reaching out to?</h2>
            <p style={styles.cardDesc}>
              Upload a screenshot of the person's LinkedIn profile header (or paste an image using <strong>Cmd+V / Ctrl+V</strong>). Gemini will extract their profile details.
            </p>

            <div 
              style={{
                ...styles.dropzone,
                borderColor: isParsingHeader ? 'var(--secondary)' : 'var(--border-color)'
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                style={{ display: 'none' }} 
                accept="image/*"
              />
              {isParsingHeader ? (
                <div style={styles.loadingWrapper}>
                  <div style={styles.spinner} />
                  <p style={{ marginTop: '12px' }}>AI is extracting LinkedIn header details...</p>
                </div>
              ) : screenshotPreview ? (
                <div style={styles.previewContainer}>
                  <img src={screenshotPreview} alt="LinkedIn Header Preview" style={styles.previewImage} />
                  <span style={styles.previewOverText}>Screenshot Loaded (Click to change)</span>
                </div>
              ) : (
                <div style={styles.dropzoneTextWrapper}>
                  <span style={styles.dropzoneIcon}>📸</span>
                  <p>Drag and drop a screenshot here, or click to upload</p>
                  <span style={styles.dropzoneSub}>Supports PNG, JPG (Or paste directly onto page)</span>
                </div>
              )}
            </div>

            <div style={styles.manualForm}>
              <div style={styles.formRow}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label" htmlFor="person-name">Full Name *</label>
                  <input
                    id="person-name"
                    type="text"
                    className="form-input"
                    value={personName}
                    onChange={(e) => setPersonName(e.target.value)}
                    placeholder="e.g. Sarah Jenkins"
                  />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label" htmlFor="person-company">Current Company *</label>
                  <input
                    id="person-company"
                    type="text"
                    className="form-input"
                    value={personCompany}
                    onChange={(e) => setPersonCompany(e.target.value)}
                    placeholder="e.g. Stripe"
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="person-title">Current Title / Role</label>
                <input
                  id="person-title"
                  type="text"
                  className="form-input"
                  value={personTitle}
                  onChange={(e) => setPersonTitle(e.target.value)}
                  placeholder="e.g. Staff Software Engineer"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="additional-context">Additional Context (Optional)</label>
                <textarea
                  id="additional-context"
                  className="form-textarea"
                  value={additionalContext}
                  onChange={(e) => setAdditionalContext(e.target.value)}
                  placeholder="Mutual connections, common interests, or anything you'd like the message to touch on..."
                  style={{ minHeight: '80px' }}
                />
              </div>
            </div>

            <div style={styles.btnRow}>
              <button 
                type="button" 
                className="btn btn-primary"
                style={{ marginLeft: 'auto' }}
                disabled={!personName.trim() || !personCompany.trim()}
                onClick={() => setCurrentStep(2)}
              >
                Next Step: Job Details →
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Job Description */}
        {currentStep === 2 && (
          <div className="glass-panel animate-fade-in" style={styles.stepCard}>
            <div style={styles.jdHeader}>
              <div>
                <h2 style={styles.cardTitle}>What role is this referral for?</h2>
                <p style={styles.cardDesc}>Provide details of the target job description so the AI can build common ground.</p>
              </div>
              <button 
                type="button" 
                className="btn btn-secondary" 
                style={styles.sampleJdBtn}
                onClick={handleLoadSampleJD}
              >
                ⚡ Load Sample Job Description
              </button>
            </div>

            <div className="form-group" style={{ marginTop: '20px' }}>
              <label className="form-label" htmlFor="job-title-input">Target Job Title *</label>
              <input
                id="job-title-input"
                type="text"
                className="form-input"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Software Engineer (L4)"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="job-desc-input">Paste Job Description *</label>
              <textarea
                id="job-desc-input"
                className="form-textarea"
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the target job description details here..."
                style={{ minHeight: '220px' }}
              />
            </div>

            <div style={styles.btnRow}>
              <button 
                type="button" 
                className="btn btn-secondary"
                onClick={() => setCurrentStep(1)}
              >
                ← Back
              </button>
              <button 
                type="button" 
                className="btn btn-primary"
                disabled={!jobTitle.trim() || !jobDescription.trim()}
                onClick={() => setCurrentStep(3)}
              >
                Next: Outreach Goals →
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Outreach Choices */}
        {currentStep === 3 && (
          <div className="glass-panel animate-fade-in" style={styles.stepCard}>
            <h2 style={styles.cardTitle}>Choose your outreach options</h2>
            <p style={styles.cardDesc}>Select how you want to reach out and configure the personality tone.</p>

            <div style={styles.choicesGrid}>
              <div className="form-group">
                <label className="form-label">Outreach Goal</label>
                <div style={styles.goalToggleContainer}>
                  <button
                    type="button"
                    style={{
                      ...styles.goalBtn,
                      background: outreachType === 'REFERRAL' ? 'var(--primary)' : 'rgba(255,255,255,0.03)',
                      color: outreachType === 'REFERRAL' ? '#ffffff' : 'var(--text-muted)'
                    }}
                    onClick={() => setOutreachType('REFERRAL')}
                  >
                    🤝 Referral Request
                    <span style={styles.goalBtnSub}>Ask directly for a job referral</span>
                  </button>
                  <button
                    type="button"
                    style={{
                      ...styles.goalBtn,
                      background: outreachType === 'COFFEE_CHAT' ? 'var(--primary)' : 'rgba(255,255,255,0.03)',
                      color: outreachType === 'COFFEE_CHAT' ? '#ffffff' : 'var(--text-muted)'
                    }}
                    onClick={() => setOutreachType('COFFEE_CHAT')}
                  >
                    ☕ Coffee Chat & Connection
                    <span style={styles.goalBtnSub}>Low friction networking request</span>
                  </button>
                </div>
              </div>

              <div style={styles.formRow}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label" htmlFor="tone-select">Outreach Tone</label>
                  <select
                    id="tone-select"
                    className="form-select"
                    value={tone}
                    onChange={(e) => setTone(e.target.value as any)}
                  >
                    <option value="professional">Professional & Polite</option>
                    <option value="casual">Casual & Friendly</option>
                    <option value="direct">Short & Direct</option>
                  </select>
                </div>

                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label" htmlFor="resume-select">Resume Alignment (Optional)</label>
                  <select
                    id="resume-select"
                    className="form-select"
                    value={selectedResumeId}
                    onChange={(e) => setSelectedResumeId(e.target.value)}
                  >
                    <option value="">-- No Resume alignment --</option>
                    {resumes.map((r) => (
                      <option key={r.id} value={r.id}>{r.title}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div style={styles.btnRow}>
              <button 
                type="button" 
                className="btn btn-secondary"
                onClick={() => setCurrentStep(2)}
              >
                ← Back
              </button>
              <button 
                type="button" 
                className="btn btn-primary"
                disabled={isGenerating}
                onClick={handleGenerate}
              >
                {isGenerating ? 'Curating Outreach...' : '✨ Generate Outreach Drafts'}
              </button>
            </div>
          </div>
        )}

        {/* Step 4: Output and Chat */}
        {currentStep === 4 && (
          <div style={styles.outputGrid} className="animate-fade-in">
            {/* Left Column: Curated Messages */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div className="glass-panel" style={styles.outputCard}>
                <div style={styles.outputCardHeader}>
                  <div>
                    <h3 style={{ margin: 0 }}>LinkedIn Connection Note</h3>
                    <span style={styles.charCount}>
                      {linkedinMessage.length} / 300 chars
                    </span>
                  </div>
                  <button 
                    className={`btn ${copiedField === 'linkedin' ? 'btn-success' : 'btn-secondary'}`}
                    style={styles.copyBtn}
                    onClick={() => handleCopy(linkedinMessage, 'linkedin')}
                  >
                    {copiedField === 'linkedin' ? '✓ Copied' : '📋 Copy'}
                  </button>
                </div>
                <textarea
                  className="form-textarea"
                  value={linkedinMessage}
                  onChange={(e) => setLinkedinMessage(e.target.value.substring(0, 300))}
                  style={{ 
                    fontFamily: 'monospace', 
                    minHeight: '90px', 
                    marginTop: '12px',
                    borderColor: linkedinMessage.length > 290 ? 'var(--warning)' : 'var(--border-color)'
                  }}
                />
                {linkedinMessage.length >= 300 && (
                  <span style={{ fontSize: '0.75rem', color: 'var(--warning)', marginTop: '4px' }}>
                    Note: LinkedIn connection notes are strictly limited to 300 characters.
                  </span>
                )}
              </div>

              <div className="glass-panel" style={styles.outputCard}>
                <div style={styles.outputCardHeader}>
                  <h3 style={{ margin: 0 }}>Email / InMail Message</h3>
                  <button 
                    className={`btn ${copiedField === 'email' ? 'btn-success' : 'btn-secondary'}`}
                    style={styles.copyBtn}
                    onClick={() => handleCopy(`${emailSubject}\n\n${emailBody}`, 'email')}
                  >
                    {copiedField === 'email' ? '✓ Copied' : '📋 Copy Full Email'}
                  </button>
                </div>
                
                <div className="form-group" style={{ marginTop: '16px', marginBottom: '12px' }}>
                  <label className="form-label" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Subject</label>
                  <input
                    type="text"
                    className="form-input"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    style={{ fontSize: '0.9rem', fontWeight: '500' }}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Body</label>
                  <textarea
                    className="form-textarea"
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    style={{ minHeight: '180px', fontSize: '0.9rem' }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px' }}>
                  <button 
                    type="button" 
                    className="btn btn-secondary" 
                    onClick={handleSaveOutreach}
                    disabled={!!saveStatus}
                  >
                    💾 {saveStatus || 'Save to Outreach History'}
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Refinement Chat */}
            <div className="glass-panel" style={styles.chatCard}>
              <div style={styles.chatHeader}>
                <h3 style={{ margin: 0 }}>Keep Going & Refine</h3>
                <span style={styles.onlineBadge}>Live Assistant</span>
              </div>

              {/* Chat messages */}
              <div style={styles.chatMessagesContainer}>
                {chatHistory.length === 0 ? (
                  <div style={styles.chatEmptyState}>
                    <div style={styles.chatEmptyIcon}>💡</div>
                    <p style={{ fontWeight: '500', color: '#ffffff' }}>Refinement Assistant</p>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                      Not quite satisfied? Ask the assistant to make tweaks, shorten the text, highlight specific skills, or ask follow-up questions about this contact.
                    </p>
                  </div>
                ) : (
                  chatHistory.map((chat, idx) => (
                    <div 
                      key={idx} 
                      style={{
                        ...styles.chatBubble,
                        alignSelf: chat.role === 'user' ? 'flex-end' : 'flex-start',
                        background: chat.role === 'user' ? 'rgba(99, 102, 241, 0.2)' : 'rgba(255, 255, 255, 0.03)',
                        borderColor: chat.role === 'user' ? 'rgba(99, 102, 241, 0.4)' : 'rgba(255, 255, 255, 0.05)'
                      }}
                    >
                      <p style={{ fontSize: '0.88rem', color: '#ffffff', whiteSpace: 'pre-wrap' }}>{chat.text}</p>
                    </div>
                  ))
                )}
                {isRefining && (
                  <div style={{ ...styles.chatBubble, alignSelf: 'flex-start', background: 'rgba(255, 255, 255, 0.02)' }}>
                    <div style={styles.typingIndicator}>
                      <span></span><span></span><span></span>
                    </div>
                  </div>
                )}
              </div>

              {/* Quick suggestions chips */}
              <div style={styles.chipRow}>
                {[
                  { text: 'Make it shorter ⚡', prompt: 'Make both messages shorter and more concise.' },
                  { text: 'Make it more casual ☕', prompt: 'Make the tone more casual, friendly, and low-friction.' },
                  { text: 'Make it more formal 👔', prompt: 'Adjust both messages to be more formal and professional.' },
                  { text: 'Focus on resume skills 🧬', prompt: 'Make sure it highlights my relevant experience and skills from my resume.' }
                ].map((chip, idx) => (
                  <button 
                    key={idx} 
                    style={styles.chip}
                    onClick={() => handleSendMessage(chip.prompt)}
                    disabled={isRefining}
                  >
                    {chip.text}
                  </button>
                ))}
              </div>

              {/* Chat Input */}
              <div style={styles.chatInputRow}>
                <input
                  type="text"
                  className="form-input"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask the AI to change the message..."
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  style={styles.chatInputBox}
                  disabled={isRefining}
                />
                <button
                  className="btn btn-primary"
                  style={styles.chatSendBtn}
                  onClick={() => handleSendMessage()}
                  disabled={isRefining || !chatInput.trim()}
                >
                  Send
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const styles = {
  container: {
    maxWidth: '1200px',
    margin: '0 auto',
    width: '100%'
  },
  pageHeader: {
    marginBottom: '24px'
  },
  titleText: {
    fontSize: '2rem',
    fontWeight: '700',
    background: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    letterSpacing: '-0.02em',
    marginBottom: '4px'
  },
  stepperContainer: {
    display: 'flex',
    justifyContent: 'space-between',
    background: 'var(--bg-surface)',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    padding: '12px 24px',
    marginBottom: '28px',
    flexWrap: 'wrap' as const,
    gap: '12px'
  },
  stepIndicator: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    paddingBottom: '4px',
    borderBottom: '2px solid transparent',
    cursor: 'pointer',
    transition: 'all 0.3s ease'
  },
  stepNumber: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '26px',
    height: '26px',
    borderRadius: '50%',
    fontSize: '0.8rem',
    fontWeight: '700',
    color: '#ffffff'
  },
  stepLabel: {
    fontSize: '0.9rem',
    fontWeight: '550'
  },
  cardWrapper: {
    width: '100%'
  },
  stepCard: {
    padding: '32px',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '24px'
  },
  cardTitle: {
    fontSize: '1.4rem',
    fontWeight: '600'
  },
  cardDesc: {
    fontSize: '0.92rem',
    color: 'var(--text-muted)',
    marginTop: '4px'
  },
  dropzone: {
    border: '2px dashed var(--border-color)',
    borderRadius: '12px',
    padding: '36px',
    textAlign: 'center' as const,
    cursor: 'pointer',
    background: 'rgba(255, 255, 255, 0.01)',
    transition: 'all 0.2s ease',
    minHeight: '150px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  dropzoneTextWrapper: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    gap: '8px'
  },
  dropzoneIcon: {
    fontSize: '2.5rem',
    marginBottom: '6px'
  },
  dropzoneSub: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)'
  },
  previewContainer: {
    position: 'relative' as const,
    width: '100%',
    maxHeight: '180px',
    overflow: 'hidden',
    borderRadius: '8px',
    border: '1px solid rgba(255,255,255,0.1)'
  },
  previewImage: {
    width: '100%',
    height: '100%',
    objectFit: 'cover' as const
  },
  previewOverText: {
    position: 'absolute' as const,
    bottom: '8px',
    right: '8px',
    background: 'rgba(0,0,0,0.7)',
    color: '#ffffff',
    fontSize: '0.75rem',
    padding: '4px 8px',
    borderRadius: '4px'
  },
  manualForm: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '16px'
  },
  formRow: {
    display: 'flex',
    gap: '20px',
    flexWrap: 'wrap' as const
  },
  btnRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: '12px',
    borderTop: '1px solid var(--border-color)',
    paddingTop: '20px'
  },
  jdHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap' as const,
    gap: '12px'
  },
  sampleJdBtn: {
    padding: '8px 14px',
    fontSize: '0.8rem',
    background: 'rgba(168, 85, 247, 0.15)',
    color: 'var(--secondary)'
  },
  choicesGrid: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '20px'
  },
  goalToggleContainer: {
    display: 'flex',
    gap: '16px',
    width: '100%',
    flexWrap: 'wrap' as const
  },
  goalBtn: {
    flex: 1,
    minWidth: '220px',
    padding: '16px 20px',
    borderRadius: '12px',
    border: '1px solid var(--border-color)',
    cursor: 'pointer',
    textAlign: 'left' as const,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '4px',
    transition: 'all 0.2s ease',
    outline: 'none'
  },
  goalBtnSub: {
    fontSize: '0.75rem',
    opacity: 0.8
  },
  outputGrid: {
    display: 'grid',
    gridTemplateColumns: '1.2fr 0.8fr',
    gap: '28px',
    alignItems: 'start'
  },
  outputCard: {
    padding: '24px'
  },
  outputCardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  charCount: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
    marginTop: '4px',
    display: 'block'
  },
  copyBtn: {
    padding: '8px 16px',
    fontSize: '0.8rem'
  },
  chatCard: {
    padding: '24px',
    display: 'flex',
    flexDirection: 'column' as const,
    height: '620px'
  },
  chatHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid var(--border-color)',
    paddingBottom: '16px',
    marginBottom: '16px'
  },
  onlineBadge: {
    fontSize: '0.75rem',
    color: 'var(--success)',
    background: 'rgba(16, 185, 129, 0.1)',
    border: '1px solid rgba(16, 185, 129, 0.2)',
    borderRadius: '12px',
    padding: '2px 8px'
  },
  chatMessagesContainer: {
    flexGrow: 1,
    overflowY: 'auto' as const,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '12px',
    paddingRight: '4px',
    marginBottom: '16px'
  },
  chatEmptyState: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center' as const,
    margin: 'auto 0',
    padding: '20px'
  },
  chatEmptyIcon: {
    fontSize: '2.5rem',
    marginBottom: '10px'
  },
  chatBubble: {
    maxWidth: '85%',
    padding: '12px 16px',
    borderRadius: '12px',
    border: '1px solid transparent',
    wordBreak: 'break-word' as const
  },
  chipRow: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    gap: '6px',
    marginBottom: '12px'
  },
  chip: {
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid var(--border-color)',
    borderRadius: '20px',
    padding: '4px 10px',
    fontSize: '0.76rem',
    color: 'var(--text-main)',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    outline: 'none'
  },
  chatInputRow: {
    display: 'flex',
    gap: '10px'
  },
  chatInputBox: {
    flexGrow: 1,
    borderRadius: '8px'
  },
  chatSendBtn: {
    padding: '0 16px'
  },
  errorBanner: {
    background: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.2)',
    color: '#f87171',
    padding: '16px',
    marginBottom: '20px',
    borderRadius: '10px'
  },
  loadingWrapper: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center'
  },
  spinner: {
    width: '32px',
    height: '32px',
    border: '3px stroke transparent',
    borderTop: '3px solid var(--primary)',
    borderRight: '3px solid var(--secondary)',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite'
  },
  typingIndicator: {
    display: 'flex',
    gap: '4px',
    padding: '4px 0',
    justifyContent: 'center',
    alignItems: 'center',
    width: '35px',
    height: '16px',
    '& span': {
      width: '6px',
      height: '6px',
      background: 'var(--text-muted)',
      borderRadius: '50%',
      animation: 'pulse 1.2s infinite ease-in-out'
    }
  }
};

export default ReferralAI;
