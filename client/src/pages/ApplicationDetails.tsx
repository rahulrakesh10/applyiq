import React, { useState, useEffect } from 'react';
import { apiRequest } from '../utils/api';

interface ApplicationDetailsProps {
  applicationId: string;
  onBack: () => void;
  resumes: any[];
}

export const ApplicationDetails: React.FC<ApplicationDetailsProps> = ({ applicationId, onBack, resumes }) => {
  const [app, setApp] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // AI action triggers
  const [atsLoading, setAtsLoading] = useState(false);
  const [tailorLoading, setTailorLoading] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);

  // Email form state
  const [emailTemplate, setEmailTemplate] = useState<'COLD_OUTREACH' | 'FOLLOW_UP' | 'NETWORKING'>('COLD_OUTREACH');
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [customCues, setCustomCues] = useState('');
  const [generatedEmail, setGeneratedEmail] = useState<any>(null);
  const [copySuccess, setCopySuccess] = useState(false);
  const [tailorViewMode, setTailorViewMode] = useState<'diff' | 'raw'>('diff');
  const [copyTailorSuccess, setCopyTailorSuccess] = useState(false);

  // Selected Resume
  const [selectedResumeId, setSelectedResumeId] = useState('');

  // Active Tab
  const [activeTab, setActiveTab] = useState<'ATS' | 'TAILOR' | 'EMAIL'>('ATS');

  useEffect(() => {
    fetchApplicationDetails();
  }, [applicationId]);

  const fetchApplicationDetails = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest(`/applications/${applicationId}`);
      setApp(data);
      if (data.resumeId) {
        setSelectedResumeId(data.resumeId);
      }
    } catch (err: any) {
      console.error(err);
      setError('Failed to load application details');
    } finally {
      setLoading(false);
    }
  };

  const handleScoreATS = async () => {
    if (!selectedResumeId) {
      alert('Please select a resume to score.');
      return;
    }
    setAtsLoading(true);
    setError(null);
    try {
      await apiRequest(`/applications/${applicationId}/ats-score`, {
        method: 'POST',
        body: JSON.stringify({ resumeId: selectedResumeId })
      });
      // Refetch details to get updated history
      await fetchApplicationDetails();
      setActiveTab('ATS');
    } catch (err: any) {
      setError(err.message || 'ATS analysis failed');
    } finally {
      setAtsLoading(false);
    }
  };

  const handleTailorResume = async () => {
    if (!selectedResumeId) {
      alert('Please select a resume to tailor.');
      return;
    }
    setTailorLoading(true);
    setError(null);
    try {
      await apiRequest(`/applications/${applicationId}/tailor`, {
        method: 'POST',
        body: JSON.stringify({ resumeId: selectedResumeId })
      });
      await fetchApplicationDetails();
      setActiveTab('TAILOR');
    } catch (err: any) {
      setError(err.message || 'Tailoring resume failed');
    } finally {
      setTailorLoading(false);
    }
  };

  const handleGenerateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailLoading(true);
    setError(null);
    setGeneratedEmail(null);
    try {
      const data = await apiRequest('/emails/generate', {
        method: 'POST',
        body: JSON.stringify({
          applicationId,
          resumeId: selectedResumeId || undefined,
          templateType: emailTemplate,
          recipientName: recipientName || undefined,
          recipientEmail: recipientEmail || undefined,
          customCues: customCues || undefined
        })
      });
      setGeneratedEmail(data);
      // Refresh app data to show updated email history
      await fetchApplicationDetails();
    } catch (err: any) {
      setError(err.message || 'Outreach email generation failed');
    } finally {
      setEmailLoading(false);
    }
  };

  const handleCopyEmail = () => {
    if (!generatedEmail) return;
    const textToCopy = `Subject: ${generatedEmail.subject}\n\n${generatedEmail.body}`;
    navigator.clipboard.writeText(textToCopy)
      .then(() => {
        setCopySuccess(true);
        setTimeout(() => setCopySuccess(false), 2000);
      })
      .catch((err) => console.error('Failed to copy text', err));
  };

  // Helper for computing LCS diffs between original and tailored resume
  const diffLines = (one: string, two: string) => {
    const a = one.split('\n');
    const b = two.split('\n');
    const matrix = Array(a.length + 1).fill(null).map(() => Array(b.length + 1).fill(0));
    
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        if (a[i-1].trim() === b[j-1].trim()) {
          matrix[i][j] = matrix[i-1][j-1] + 1;
        } else {
          matrix[i][j] = Math.max(matrix[i-1][j], matrix[i][j-1]);
        }
      }
    }
    
    let i = a.length;
    let j = b.length;
    const result: { type: 'added' | 'removed' | 'unchanged', text: string }[] = [];
    
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && a[i-1].trim() === b[j-1].trim()) {
        result.unshift({ type: 'unchanged', text: a[i-1] });
        i--;
        j--;
      } else if (j > 0 && (i === 0 || matrix[i][j-1] >= matrix[i-1][j])) {
        result.unshift({ type: 'added', text: b[j-1] });
        j--;
      } else {
        result.unshift({ type: 'removed', text: a[i-1] });
        i--;
      }
    }
    return result;
  };

  if (loading) {
    return <div style={styles.loading}>Loading application details...</div>;
  }

  if (error && !app) {
    return (
      <div className="glass-panel" style={styles.errorBanner}>
        <p>{error}</p>
        <button className="btn btn-secondary" onClick={onBack} style={{ marginTop: '12px' }}>Back to board</button>
      </div>
    );
  }

  // Parse feedback from latest analysis if it exists
  const latestAnalysis = app?.atsAnalyses && app.atsAnalyses[0];
  let parsedFeedback: any = null;
  if (latestAnalysis && latestAnalysis.feedback) {
    try {
      parsedFeedback = JSON.parse(latestAnalysis.feedback);
    } catch {
      parsedFeedback = { recommendations: latestAnalysis.feedback };
    }
  }

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'var(--success)';
    if (score >= 50) return 'var(--warning)';
    return 'var(--danger)';
  };

  return (
    <div className="animate-fade-in" style={styles.container}>
      <button className="btn btn-secondary" onClick={onBack} style={styles.backBtn}>
        &larr; Back to Board
      </button>

      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>{app.jobTitle}</h1>
          <p style={styles.subtitle}>{app.companyName} &bull; <span style={{ color: 'var(--primary)', fontWeight: '600' }}>{app.status}</span></p>
        </div>
        
        {/* Linked Resume Picker */}
        <div style={styles.resumeSelector}>
          <label className="form-label" htmlFor="details-link-resume">Linked Base Resume</label>
          <select
            id="details-link-resume"
            className="form-select"
            value={selectedResumeId}
            onChange={(e) => setSelectedResumeId(e.target.value)}
            style={styles.resumeSelect}
          >
            <option value="">-- Select Resume --</option>
            {resumes.map(r => (
              <option key={r.id} value={r.id}>{r.title}</option>
            ))}
          </select>
        </div>
      </div>

      {error && <div className="glass-panel" style={styles.errorBanner}>{error}</div>}

      <div style={styles.mainGrid}>
        {/* Left Column: Job Description and Application details */}
        <div style={styles.leftCol}>
          <div className="glass-panel" style={styles.detailsCard}>
            <h2 style={styles.sectionTitle}>Job Description</h2>
            <div style={styles.jobDescContent}>
              {app.jobDescription ? (
                <pre style={styles.preText}>{app.jobDescription}</pre>
              ) : (
                <p style={styles.noDesc}>No job description provided. Edit the application to add one for AI features.</p>
              )}
            </div>
          </div>
          
          {/* Action Trigger Buttons */}
          <div style={styles.actionPanel}>
            <button 
              className="btn btn-primary" 
              onClick={handleScoreATS}
              disabled={atsLoading || !selectedResumeId || !app.jobDescription}
              style={{ flex: 1 }}
            >
              {atsLoading ? 'Analyzing...' : 'Calculate ATS Score'}
            </button>
            <button 
              className="btn btn-secondary" 
              onClick={handleTailorResume}
              disabled={tailorLoading || !selectedResumeId || !app.jobDescription}
              style={{ flex: 1 }}
            >
              {tailorLoading ? 'Rewriting...' : 'Tailor Resume (AI)'}
            </button>
          </div>
        </div>

        {/* Right Column: AI Outputs (ATS score, tailor diff, email outputs) */}
        <div style={styles.rightCol}>
          {/* Tab Navigation */}
          <div style={styles.tabNav}>
            <button 
              style={{ ...styles.tabBtn, borderBottomColor: activeTab === 'ATS' ? 'var(--primary)' : 'transparent' }}
              onClick={() => setActiveTab('ATS')}
            >
              ATS Match Analysis
            </button>
            <button 
              style={{ ...styles.tabBtn, borderBottomColor: activeTab === 'TAILOR' ? 'var(--primary)' : 'transparent' }}
              onClick={() => setActiveTab('TAILOR')}
            >
              Tailored Resume (Diff)
            </button>
            <button 
              style={{ ...styles.tabBtn, borderBottomColor: activeTab === 'EMAIL' ? 'var(--primary)' : 'transparent' }}
              onClick={() => setActiveTab('EMAIL')}
            >
              Cold Outreach Emails
            </button>
          </div>

          <div className="glass-panel" style={styles.tabContentCard}>
            {/* ATS Analysis Tab */}
            {activeTab === 'ATS' && (
              <div>
                {latestAnalysis ? (
                  <div style={styles.atsContainer}>
                    {/* Score Wheel */}
                    <div style={styles.scoreHeader}>
                      <div 
                        style={{
                          ...styles.scoreDial,
                          borderColor: getScoreColor(latestAnalysis.score)
                        }}
                      >
                        <span style={{ fontSize: '2.5rem', fontWeight: 'bold' }}>{latestAnalysis.score}</span>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>match score</span>
                      </div>
                      <div>
                        <h3>ATS Optimization Feedback</h3>
                        <p style={{ fontSize: '0.85rem' }}>Evaluated on {new Date(latestAnalysis.createdAt).toLocaleDateString()}</p>
                      </div>
                    </div>

                    {parsedFeedback && (
                      <div style={styles.feedbackDetails}>
                        <div style={styles.feedbackSection}>
                          <h4 style={{ color: 'var(--success)', marginBottom: '8px' }}>Matched Keywords & Skills</h4>
                          {parsedFeedback.skillsMatched && parsedFeedback.skillsMatched.length > 0 ? (
                            <div style={styles.badgeCloud}>
                              {parsedFeedback.skillsMatched.map((s: string, idx: number) => (
                                <span key={idx} style={styles.successBadge}>{s}</span>
                              ))}
                            </div>
                          ) : (
                            <p style={styles.noDataText}>No keywords matched. Need optimization.</p>
                          )}
                        </div>

                        <div style={styles.feedbackSection}>
                          <h4 style={{ color: 'var(--danger)', marginBottom: '8px' }}>Missing Keywords & Skills</h4>
                          {parsedFeedback.skillsMissing && parsedFeedback.skillsMissing.length > 0 ? (
                            <div style={styles.badgeCloud}>
                              {parsedFeedback.skillsMissing.map((s: string, idx: number) => (
                                <span key={idx} style={styles.dangerBadge}>{s}</span>
                              ))}
                            </div>
                          ) : (
                            <p style={styles.noDataText}>No critical missing keywords! Excellent.</p>
                          )}
                        </div>

                        <div style={styles.feedbackSection}>
                          <h4 style={{ color: '#ffffff', marginBottom: '8px' }}>Actionable Recommendations</h4>
                          <div style={styles.recommendationsText}>
                            {parsedFeedback.recommendations}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={styles.emptyTabState}>
                    <h3>No ATS analysis computed yet</h3>
                    <p>Click "Calculate ATS Score" on the left to evaluate your resume against this job posting using AI.</p>
                  </div>
                )}
              </div>
            )}

            {/* Resume Tailoring Tab */}
            {activeTab === 'TAILOR' && (
              <div>
                {latestAnalysis?.tailoredResumeContent ? (
                  <div style={styles.tailorContainer}>
                    <div style={styles.tailorHeader}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', flexWrap: 'wrap', gap: '15px' }}>
                        <div>
                          <h3 style={{ margin: 0 }}>AI-Tailored Resume</h3>
                          <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                            We highlighted matching skills and generated optimal bullet points.
                          </p>
                        </div>
                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                          <div style={{ display: 'inline-flex', background: 'rgba(255,255,255,0.05)', borderRadius: '6px', padding: '2px', border: '1px solid var(--border-color)' }}>
                            <button 
                              type="button"
                              className="btn"
                              style={{ 
                                padding: '4px 10px', 
                                fontSize: '0.75rem', 
                                background: tailorViewMode === 'diff' ? 'var(--primary)' : 'transparent',
                                border: 'none',
                                color: '#ffffff',
                                borderRadius: '4px',
                                cursor: 'pointer'
                              }}
                              onClick={() => setTailorViewMode('diff')}
                            >
                              Diff View
                            </button>
                            <button 
                              type="button"
                              className="btn"
                              style={{ 
                                padding: '4px 10px', 
                                fontSize: '0.75rem', 
                                background: tailorViewMode === 'raw' ? 'var(--primary)' : 'transparent',
                                border: 'none',
                                color: '#ffffff',
                                borderRadius: '4px',
                                cursor: 'pointer'
                              }}
                              onClick={() => setTailorViewMode('raw')}
                            >
                              Final Version
                            </button>
                          </div>
                          <button 
                            type="button"
                            className="btn btn-secondary" 
                            style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                            onClick={() => {
                              if (latestAnalysis?.tailoredResumeContent) {
                                navigator.clipboard.writeText(latestAnalysis.tailoredResumeContent)
                                  .then(() => {
                                    setCopyTailorSuccess(true);
                                    setTimeout(() => setCopyTailorSuccess(false), 2000);
                                  });
                              }
                            }}
                          >
                            {copyTailorSuccess ? 'Copied!' : 'Copy'}
                          </button>
                        </div>
                      </div>
                    </div>
                    
                    {tailorViewMode === 'diff' ? (
                      <div style={styles.diffBox}>
                        {diffLines(app.resume?.content || '', latestAnalysis.tailoredResumeContent).map((line, idx) => {
                          let lineStyle = {};
                          let prefix = ' ';
                          if (line.type === 'added') {
                            lineStyle = { background: 'rgba(16, 185, 129, 0.15)', color: '#34d399' };
                            prefix = '+';
                          } else if (line.type === 'removed') {
                            lineStyle = { background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', textDecoration: 'line-through' };
                            prefix = '-';
                          }
                          
                          return (
                            <div key={idx} style={{ ...styles.diffLine, ...lineStyle }}>
                              <span style={styles.diffPrefix}>{prefix}</span>
                              <span>{line.text}</span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div style={styles.diffBox}>
                        <textarea
                          readOnly
                          value={latestAnalysis.tailoredResumeContent}
                          style={{
                            width: '100%',
                            height: '350px',
                            background: 'transparent',
                            border: 'none',
                            color: '#e5e7eb',
                            fontFamily: 'monospace',
                            fontSize: '0.85rem',
                            resize: 'none',
                            outline: 'none',
                            whiteSpace: 'pre-wrap'
                          }}
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={styles.emptyTabState}>
                    <h3>No tailored resume generated yet</h3>
                    <p>Click "Tailor Resume (AI)" on the left to generate an optimized version matching the job description.</p>
                  </div>
                )}
              </div>
            )}

            {/* Cold Email Generator Tab */}
            {activeTab === 'EMAIL' && (
              <div>
                <form onSubmit={handleGenerateEmail} style={styles.emailForm}>
                  <div style={styles.formRow}>
                    <div className="form-group" style={{ flex: 1 }}>
                      <label className="form-label" htmlFor="email-template">Outreach Type</label>
                      <select
                        id="email-template"
                        className="form-select"
                        value={emailTemplate}
                        onChange={(e) => setEmailTemplate(e.target.value as any)}
                      >
                        <option value="COLD_OUTREACH">Cold Outreach to Recruiter</option>
                        <option value="NETWORKING">Networking Peer Coffee Chat</option>
                        <option value="FOLLOW_UP">Application Follow-up</option>
                      </select>
                    </div>
                  </div>

                  <div style={styles.formRow}>
                    <div className="form-group" style={{ flex: 1 }}>
                      <label className="form-label" htmlFor="recipient-name">Recipient Name (Optional)</label>
                      <input
                        id="recipient-name"
                        type="text"
                        className="form-input"
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        placeholder="John Doe"
                      />
                    </div>
                    <div className="form-group" style={{ flex: 1 }}>
                      <label className="form-label" htmlFor="recipient-email">Recipient Email (Optional)</label>
                      <input
                        id="recipient-email"
                        type="email"
                        className="form-input"
                        value={recipientEmail}
                        onChange={(e) => setRecipientEmail(e.target.value)}
                        placeholder="johndoe@company.com"
                      />
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="custom-cues">Custom Customization Cues (Optional)</label>
                    <input
                      id="custom-cues"
                      type="text"
                      className="form-input"
                      value={customCues}
                      onChange={(e) => setCustomCues(e.target.value)}
                      placeholder="e.g. Focus on my Node.js experience and backend scaling metrics"
                    />
                  </div>

                  <button 
                    type="submit" 
                    className="btn btn-primary" 
                    disabled={emailLoading || !selectedResumeId}
                    style={{ alignSelf: 'flex-start' }}
                  >
                    {emailLoading ? 'Generating draft...' : 'Generate AI Email'}
                  </button>
                </form>

                {generatedEmail && (
                  <div style={styles.emailResult} className="animate-fade-in">
                    <div style={styles.emailResultHeader}>
                      <h4>Generated Output</h4>
                      <button className="btn btn-secondary" onClick={handleCopyEmail} style={styles.copyBtn}>
                        {copySuccess ? 'Copied!' : 'Copy to Clipboard'}
                      </button>
                    </div>

                    <div style={styles.emailFields}>
                      <div style={styles.emailField}>
                        <strong>Subject:</strong> {generatedEmail.subject}
                      </div>
                      <div style={styles.emailFieldBody}>
                        <pre style={styles.emailBodyPre}>{generatedEmail.body}</pre>
                      </div>
                    </div>
                  </div>
                )}

                {/* Email History */}
                {app.emails && app.emails.length > 0 && (
                  <div style={styles.emailHistorySection}>
                    <h4 style={styles.historyTitle}>Past Drafts</h4>
                    <div style={styles.historyList}>
                      {app.emails.map((e: any) => (
                        <div key={e.id} style={styles.historyCard}>
                          <div style={styles.historyHeader}>
                            <strong>{e.templateType.replace('_', ' ')}</strong>
                            <span>{new Date(e.createdAt).toLocaleDateString()}</span>
                          </div>
                          <div style={{ fontSize: '0.85rem', color: '#ffffff', margin: '4px 0' }}>
                            Subject: {e.subject}
                          </div>
                          <details style={{ marginTop: '8px' }}>
                            <summary style={styles.historySummary}>View Content</summary>
                            <pre style={styles.historyPre}>{e.body}</pre>
                          </details>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const styles = {
  container: {
    width: '100%'
  },
  loading: {
    padding: '40px',
    textAlign: 'center' as const,
    fontSize: '1.2rem'
  },
  backBtn: {
    marginBottom: '20px',
    padding: '8px 16px',
    fontSize: '0.85rem'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '30px',
    flexWrap: 'wrap' as const,
    gap: '20px'
  },
  title: {
    fontSize: '2rem'
  },
  subtitle: {
    fontSize: '1rem',
    color: 'var(--text-muted)',
    marginTop: '6px'
  },
  resumeSelector: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '6px'
  },
  resumeSelect: {
    minWidth: '220px',
    padding: '8px 12px'
  },
  errorBanner: {
    background: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.2)',
    color: '#f87171',
    padding: '16px',
    marginBottom: '24px',
    borderRadius: '10px'
  },
  mainGrid: {
    display: 'grid',
    gridTemplateColumns: '4.5fr 5.5fr',
    gap: '30px',
    alignItems: 'start'
  },
  leftCol: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '20px'
  },
  rightCol: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '20px'
  },
  detailsCard: {
    padding: '24px'
  },
  sectionTitle: {
    fontSize: '1.2rem',
    marginBottom: '16px'
  },
  jobDescContent: {
    maxHeight: '400px',
    overflowY: 'auto' as const,
    background: 'rgba(0,0,0,0.2)',
    padding: '16px',
    borderRadius: '8px',
    border: '1px solid rgba(255,255,255,0.03)'
  },
  preText: {
    whiteSpace: 'pre-wrap' as const,
    fontFamily: 'var(--font-sans)',
    fontSize: '0.9rem',
    color: '#d1d5db',
    lineHeight: '1.5'
  },
  noDesc: {
    textAlign: 'center' as const,
    padding: '20px',
    color: 'var(--text-muted)'
  },
  actionPanel: {
    display: 'flex',
    gap: '16px'
  },
  tabNav: {
    display: 'flex',
    borderBottom: '1px solid var(--border-color)',
    gap: '16px'
  },
  tabBtn: {
    padding: '12px 8px',
    background: 'transparent',
    border: 'none',
    borderBottom: '3px solid transparent',
    color: '#ffffff',
    fontSize: '0.95rem',
    cursor: 'pointer',
    fontWeight: '550',
    transition: 'all 0.2s ease',
    outline: 'none'
  },
  tabContentCard: {
    padding: '30px',
    minHeight: '480px'
  },
  emptyTabState: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center' as const,
    height: '350px',
    color: 'var(--text-muted)',
    gap: '12px'
  },
  // ATS styling
  atsContainer: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '24px'
  },
  scoreHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '24px'
  },
  scoreDial: {
    width: '100px',
    height: '100px',
    borderRadius: '50%',
    border: '8px solid',
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(0,0,0,0.2)'
  },
  feedbackDetails: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '20px'
  },
  feedbackSection: {
    borderTop: '1px solid rgba(255,255,255,0.05)',
    paddingTop: '16px'
  },
  badgeCloud: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    gap: '8px',
    marginTop: '6px'
  },
  successBadge: {
    background: 'rgba(16, 185, 129, 0.15)',
    color: '#34d399',
    border: '1px solid rgba(16, 185, 129, 0.3)',
    borderRadius: '20px',
    padding: '4px 12px',
    fontSize: '0.8rem',
    fontWeight: '500'
  },
  dangerBadge: {
    background: 'rgba(239, 68, 68, 0.15)',
    color: '#f87171',
    border: '1px solid rgba(239, 68, 68, 0.3)',
    borderRadius: '20px',
    padding: '4px 12px',
    fontSize: '0.8rem',
    fontWeight: '500'
  },
  noDataText: {
    fontSize: '0.85rem',
    color: 'var(--text-muted)'
  },
  recommendationsText: {
    fontSize: '0.9rem',
    color: '#d1d5db',
    lineHeight: '1.6',
    whiteSpace: 'pre-wrap' as const
  },
  // Tailor styling
  tailorContainer: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '20px'
  },
  tailorHeader: {
    marginBottom: '8px'
  },
  diffBox: {
    fontFamily: 'monospace',
    fontSize: '0.85rem',
    background: 'rgba(0,0,0,0.3)',
    border: '1px solid rgba(255,255,255,0.05)',
    borderRadius: '8px',
    padding: '16px',
    maxHeight: '400px',
    overflowY: 'auto' as const
  },
  diffLine: {
    display: 'flex',
    padding: '2px 4px',
    borderRadius: '2px',
    whiteSpace: 'pre-wrap' as const
  },
  diffPrefix: {
    width: '20px',
    userSelect: 'none' as const,
    opacity: 0.6
  },
  // Email styling
  emailForm: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '16px',
    marginBottom: '30px'
  },
  formRow: {
    display: 'flex',
    gap: '16px'
  },
  emailResult: {
    border: '1px solid rgba(99, 102, 241, 0.2)',
    borderRadius: '10px',
    background: 'rgba(99, 102, 241, 0.03)',
    padding: '20px',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '16px'
  },
  emailResultHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  copyBtn: {
    padding: '6px 12px',
    fontSize: '0.8rem'
  },
  emailFields: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '10px'
  },
  emailField: {
    padding: '10px 14px',
    background: 'rgba(0,0,0,0.2)',
    borderRadius: '6px',
    fontSize: '0.9rem',
    border: '1px solid rgba(255,255,255,0.03)'
  },
  emailFieldBody: {
    padding: '14px',
    background: 'rgba(0,0,0,0.2)',
    borderRadius: '6px',
    border: '1px solid rgba(255,255,255,0.03)',
    overflowX: 'auto' as const
  },
  emailBodyPre: {
    whiteSpace: 'pre-wrap' as const,
    fontFamily: 'var(--font-sans)',
    fontSize: '0.9rem',
    lineHeight: '1.6',
    color: '#e5e7eb'
  },
  emailHistorySection: {
    marginTop: '32px',
    borderTop: '1px solid rgba(255,255,255,0.05)',
    paddingTop: '24px'
  },
  historyTitle: {
    fontSize: '1.1rem',
    marginBottom: '16px'
  },
  historyList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '16px'
  },
  historyCard: {
    background: 'rgba(255,255,255,0.02)',
    border: '1px solid rgba(255,255,255,0.04)',
    borderRadius: '8px',
    padding: '16px'
  },
  historyHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '0.8rem',
    color: 'var(--text-muted)'
  },
  historySummary: {
    cursor: 'pointer',
    color: 'var(--primary)',
    fontSize: '0.85rem',
    fontWeight: '500',
    outline: 'none'
  },
  historyPre: {
    marginTop: '10px',
    padding: '12px',
    background: 'rgba(0,0,0,0.3)',
    borderRadius: '6px',
    fontSize: '0.85rem',
    whiteSpace: 'pre-wrap' as const,
    fontFamily: 'var(--font-sans)'
  }
};
export default ApplicationDetails;
