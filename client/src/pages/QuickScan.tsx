import React, { useState, useRef, useEffect } from 'react';
import { apiRequest } from '../utils/api';

interface QuickScanProps {
  resumes: any[];
  onSaveSuccess?: () => void;
}

const BOMBARDIER_JD_EXAMPLE = `Bombardier · 7 hours ago
Intern, Data Science (Fall 2026)
Dorval, Quebec, Canada
Internship | Hybrid | Intern
Start in 2026 Fall

Bombardier is a global leader in aviation, creating innovative and game-changing planes. They are seeking an Intern in Data Science to support model development and evaluation through data preparation and feature engineering, while collaborating with developers to deliver AI solutions.

Responsibilities:
- Preparing and refining training datasets to support model development and evaluation
- Applying feature engineering techniques to transform and enrich data
- Developing and optimizing Python scripts for data processing, automation, and model experimentation
- Collaborating with developers to build and deliver production ready AI solutions
- Using cloud-based AI and data services within model development and deployment workflows
- Deploying AI solutions and monitoring their performance in production environments
- Troubleshooting and improving AI solutions built on Databricks and Azure
- Prototyping and assessing machine learning models for a variety of use cases
- Using DevOps and MLOps best practices for CI/CD, testing, and version control of ML solutions

Qualifications:
- Python scripting
- Feature engineering
- Machine learning
- Deep learning
- Cloud AI services, Databricks, Azure AI
- DevOps, MLOps, CI/CD, Model monitoring, Version control
- Enrolled in undergraduate/graduate program in CS, DS, engineering, or related applied science
- Collaborative team player, autonomous, ownership, proactive problem-solver`;

export const QuickScan: React.FC<QuickScanProps> = ({ resumes, onSaveSuccess }) => {
  const [useRawResume, setUseRawResume] = useState(false);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [rawResumeTitle, setRawResumeTitle] = useState('');
  const [rawResumeContent, setRawResumeContent] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  
  // Scoring state
  const [scanLoading, setScanLoading] = useState(false);
  const [scanResult, setScanResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  // Modal dialog state for saving to Kanban
  const [saveLoading, setSaveLoading] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [appStatus, setAppStatus] = useState('WISHLIST');
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    // Setup closedby event handling fallback for dialog
    const dialog = dialogRef.current;
    if (dialog && !('closedBy' in HTMLDialogElement.prototype)) {
      const handleDialogClick = (event: MouseEvent) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const isDialogContent = (
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width
        );
        if (!isDialogContent) {
          dialog.close();
        }
      };
      dialog.addEventListener('click', handleDialogClick);
      return () => {
        dialog.removeEventListener('click', handleDialogClick);
      };
    }
  }, []);

  const handleFillBombardier = () => {
    setJobDescription(BOMBARDIER_JD_EXAMPLE);
    setCompanyName('Bombardier');
    setJobTitle('Intern, Data Science (Fall 2026)');
  };

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setScanResult(null);

    // Validate inputs
    if (!jobDescription.trim()) {
      setError('Please provide a job description.');
      return;
    }

    if (!useRawResume && !selectedResumeId) {
      setError('Please select a base resume to compare.');
      return;
    }

    if (useRawResume && !rawResumeContent.trim()) {
      setError('Please paste your resume content.');
      return;
    }

    setScanLoading(true);

    try {
      const payload: any = { jobDescription };
      if (useRawResume) {
        payload.resumeContent = rawResumeContent;
      } else {
        payload.resumeId = selectedResumeId;
      }

      const result = await apiRequest('/applications/quick-scan', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      setScanResult(result);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'ATS Quick Scan failed. Please check your network and Gemini API key.');
    } finally {
      setScanLoading(false);
    }
  };

  const handleOpenSaveModal = () => {
    // Attempt to parse company and title if not already filled
    if (!companyName) {
      setCompanyName('Bombardier');
    }
    if (!jobTitle) {
      setJobTitle('Intern, Data Science (Fall 2026)');
    }
    dialogRef.current?.showModal();
  };

  const handleCloseSaveModal = () => {
    dialogRef.current?.close();
  };

  const handleSaveToKanban = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaveLoading(true);

    try {
      let finalResumeId = selectedResumeId;

      // 1. If user pasted a raw resume, we must save it first
      if (useRawResume) {
        const resumeTitle = rawResumeTitle.trim() || `Pasted Resume - ${companyName}`;
        const newResume = await apiRequest('/resumes', {
          method: 'POST',
          body: JSON.stringify({
            title: resumeTitle,
            content: rawResumeContent
          })
        });
        finalResumeId = newResume.id;
      }

      // 2. Create the application
      const newApp = await apiRequest('/applications', {
        method: 'POST',
        body: JSON.stringify({
          companyName,
          jobTitle,
          jobDescription,
          status: appStatus,
          resumeId: finalResumeId || null
        })
      });

      // 3. Immediately trigger ATS analysis on the application so the score is saved/cached
      if (finalResumeId) {
        await apiRequest(`/applications/${newApp.id}/ats-score`, {
          method: 'POST',
          body: JSON.stringify({ resumeId: finalResumeId })
        });
      }

      handleCloseSaveModal();
      if (onSaveSuccess) {
        onSaveSuccess();
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to save application to Kanban board.');
    } finally {
      setSaveLoading(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'var(--success)';
    if (score >= 50) return 'var(--warning)';
    return 'var(--danger)';
  };

  const strokeDasharray = 2 * Math.PI * 45;
  const scorePercent = scanResult ? scanResult.score : 0;
  const strokeDashoffset = strokeDasharray * (1 - scorePercent / 100);

  return (
    <div className="animate-fade-in" style={styles.container}>
      <div style={styles.pageHeader}>
        <h1>Resume Quick Scan & Compare</h1>
        <p>Instantly compare any resume against a job description. Review metrics, see skill alignments, and save to your board in one click.</p>
      </div>

      {error && <div className="glass-panel" style={styles.errorBanner}>{error}</div>}

      <div style={styles.layoutGrid}>
        {/* Left Column: Inputs */}
        <div className="glass-panel" style={styles.inputCard}>
          <h2 style={styles.sectionTitle}>1. Upload / Select Resume</h2>
          
          <form onSubmit={handleScan} style={styles.form}>
            {/* Toggle between saved and raw */}
            <div style={styles.toggleRow}>
              <button
                type="button"
                className={`btn ${!useRawResume ? 'btn-primary' : 'btn-secondary'}`}
                style={styles.toggleBtn}
                onClick={() => setUseRawResume(false)}
              >
                Saved Resume
              </button>
              <button
                type="button"
                className={`btn ${useRawResume ? 'btn-primary' : 'btn-secondary'}`}
                style={styles.toggleBtn}
                onClick={() => setUseRawResume(true)}
              >
                Paste Plain Text
              </button>
            </div>

            {!useRawResume ? (
              <div className="form-group">
                <label className="form-label" htmlFor="scan-resume-select">Select Saved Resume *</label>
                <select
                  id="scan-resume-select"
                  className="form-select"
                  value={selectedResumeId}
                  onChange={(e) => setSelectedResumeId(e.target.value)}
                  required={!useRawResume}
                >
                  <option value="">-- Choose Resume --</option>
                  {resumes.map(r => (
                    <option key={r.id} value={r.id}>{r.title}</option>
                  ))}
                </select>
              </div>
            ) : (
              <>
                <div className="form-group">
                  <label className="form-label" htmlFor="scan-raw-title">Resume Title (Optional)</label>
                  <input
                    id="scan-raw-title"
                    type="text"
                    className="form-input"
                    value={rawResumeTitle}
                    onChange={(e) => setRawResumeTitle(e.target.value)}
                    placeholder="e.g. My Fall 2026 DS Resume"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="scan-raw-content">Paste Resume Content *</label>
                  <textarea
                    id="scan-raw-content"
                    className="form-textarea"
                    value={rawResumeContent}
                    onChange={(e) => setRawResumeContent(e.target.value)}
                    placeholder="Paste the plain text or markdown of your resume here..."
                    style={{ minHeight: '150px', fontFamily: 'monospace', fontSize: '0.85rem' }}
                    required={useRawResume}
                  />
                </div>
              </>
            )}

            <div style={{ height: '1px', background: 'var(--border-color)', margin: '10px 0' }} />

            <div style={styles.jdHeader}>
              <h2 style={{ ...styles.sectionTitle, margin: 0 }}>2. Job Description</h2>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '6px 12px', fontSize: '0.8rem', background: 'rgba(168, 85, 247, 0.15)', color: 'var(--secondary)' }}
                onClick={handleFillBombardier}
              >
                ⚡ Load Bombardier Example
              </button>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="scan-jd">Paste Job Description Content *</label>
              <textarea
                id="scan-jd"
                className="form-textarea"
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the full job post details here..."
                style={{ minHeight: '220px', fontSize: '0.9rem' }}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', padding: '14px', fontSize: '1rem', marginTop: '10px' }}
              disabled={scanLoading}
            >
              {scanLoading ? 'Analyzing & Scoring...' : '🔍 Scan & Compare'}
            </button>
          </form>
        </div>

        {/* Right Column: Results */}
        <div className="glass-panel" style={styles.resultsCard}>
          {scanLoading ? (
            <div style={styles.loadingWrapper}>
              <div style={styles.spinner} />
              <h3>Running ATS Semantic Match Analysis...</h3>
              <p>Gemini is parsing skills, calculating keyword coverage, and extracting feedback.</p>
            </div>
          ) : scanResult ? (
            <div style={styles.resultsWrapper} className="animate-fade-in">
              <div style={styles.resultsHeader}>
                <div>
                  <h2 style={{ margin: 0 }}>ATS Analysis Report</h2>
                  <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem' }}>Calculated instantly via AI scoring model</p>
                </div>
                <button
                  className="btn btn-primary"
                  style={{ padding: '10px 16px', fontSize: '0.85rem' }}
                  onClick={handleOpenSaveModal}
                >
                  📌 Save as Application
                </button>
              </div>

              {/* Score Wheel Section */}
              <div style={styles.scoreSection}>
                <div style={styles.dialContainer}>
                  <svg width="110" height="110" viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)' }}>
                    <circle
                      cx="50"
                      cy="50"
                      r="45"
                      fill="transparent"
                      stroke="rgba(255, 255, 255, 0.03)"
                      strokeWidth="7"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="45"
                      fill="transparent"
                      stroke={getScoreColor(scanResult.score)}
                      strokeWidth="7"
                      strokeDasharray={strokeDasharray}
                      strokeDashoffset={strokeDashoffset}
                      strokeLinecap="round"
                      style={{ transition: 'stroke-dashoffset 1s ease-out' }}
                    />
                  </svg>
                  <div style={styles.dialText}>
                    <span style={{ fontSize: '1.8rem', fontWeight: '700', color: '#ffffff' }}>
                      {scanResult.score}%
                    </span>
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Match
                    </span>
                  </div>
                </div>

                <div style={styles.scoreSummary}>
                  <h3 style={{ fontSize: '1.2rem', color: getScoreColor(scanResult.score) }}>
                    {scanResult.score >= 80 ? 'Excellent Match' : scanResult.score >= 50 ? 'Moderate Match' : 'Weak Match'}
                  </h3>
                  <p style={{ fontSize: '0.9rem', marginTop: '4px' }}>
                    Your resume matches {scanResult.score}% of the required keywords and qualifications in the job description.
                  </p>
                </div>
              </div>

              {/* Skills Grid */}
              <div style={styles.skillsContainer}>
                <div style={styles.skillBox}>
                  <h4 style={{ color: 'var(--success)', marginBottom: '10px', fontSize: '0.95rem' }}>
                    ✓ Matched Skills ({scanResult.skillsMatched.length})
                  </h4>
                  {scanResult.skillsMatched.length > 0 ? (
                    <div style={styles.tagCloud}>
                      {scanResult.skillsMatched.map((skill: string, index: number) => (
                        <span key={index} style={styles.matchedTag}>{skill}</span>
                      ))}
                    </div>
                  ) : (
                    <p style={styles.noDataText}>No direct skills matched yet.</p>
                  )}
                </div>

                <div style={styles.skillBox}>
                  <h4 style={{ color: 'var(--danger)', marginBottom: '10px', fontSize: '0.95rem' }}>
                    ✗ Missing Skills ({scanResult.skillsMissing.length})
                  </h4>
                  {scanResult.skillsMissing.length > 0 ? (
                    <div style={styles.tagCloud}>
                      {scanResult.skillsMissing.map((skill: string, index: number) => (
                        <span key={index} style={styles.missingTag}>{skill}</span>
                      ))}
                    </div>
                  ) : (
                    <p style={styles.noDataText}>Excellent! No critical missing skills detected.</p>
                  )}
                </div>
              </div>

              {/* Recommendations */}
              <div style={styles.recBox}>
                <h4 style={{ marginBottom: '10px', fontSize: '1rem', color: '#ffffff' }}>Actionable Recommendations</h4>
                <div style={styles.recText}>
                  {scanResult.recommendations}
                </div>
              </div>
            </div>
          ) : (
            <div style={styles.emptyResults}>
              <div style={styles.visualIcon}>⚡</div>
              <h3>Scan Results Panel</h3>
              <p>Select your resume, enter the target job description details on the left, and click Scan to run a comprehensive ATS audit.</p>
            </div>
          )}
        </div>
      </div>

      {/* HTML5 Modal Dialog for Saving */}
      <dialog
        ref={dialogRef}
        id="saveAppDialog"
        closedby="any"
        style={styles.dialog}
      >
        <div style={styles.dialogContent}>
          <div style={styles.dialogHeader}>
            <h2>Save to Applications Board</h2>
            <button style={styles.dialogCloseBtn} onClick={handleCloseSaveModal}>&times;</button>
          </div>

          <form onSubmit={handleSaveToKanban} style={styles.dialogForm}>
            <div className="form-group">
              <label className="form-label" htmlFor="modal-company">Company Name *</label>
              <input
                id="modal-company"
                type="text"
                className="form-input"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Google"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="modal-title">Job Title *</label>
              <input
                id="modal-title"
                type="text"
                className="form-input"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Software Engineer"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="modal-status">Kanban Status</label>
              <select
                id="modal-status"
                className="form-select"
                value={appStatus}
                onChange={(e) => setAppStatus(e.target.value)}
              >
                <option value="WISHLIST">Wishlist</option>
                <option value="APPLIED">Applied</option>
                <option value="INTERVIEW">Interview</option>
                <option value="OFFER">Offer</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>

            <div style={styles.dialogButtons}>
              <button type="button" className="btn btn-secondary" onClick={handleCloseSaveModal}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saveLoading}>
                {saveLoading ? 'Saving...' : 'Save & Track'}
              </button>
            </div>
          </form>
        </div>
      </dialog>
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
    marginBottom: '28px'
  },
  layoutGrid: {
    display: 'grid',
    gridTemplateColumns: '1.1fr 0.9fr',
    gap: '28px',
    alignItems: 'start'
  },
  inputCard: {
    padding: '24px'
  },
  resultsCard: {
    padding: '24px',
    minHeight: '620px',
    display: 'flex',
    flexDirection: 'column' as const
  },
  sectionTitle: {
    fontSize: '1.2rem',
    marginBottom: '16px',
    fontWeight: '600'
  },
  form: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '14px'
  },
  toggleRow: {
    display: 'flex',
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    padding: '4px',
    gap: '4px',
    marginBottom: '12px'
  },
  toggleBtn: {
    flex: 1,
    padding: '8px 12px',
    fontSize: '0.85rem',
    border: 'none',
    boxShadow: 'none'
  },
  jdHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '6px',
    flexWrap: 'wrap' as const,
    gap: '10px'
  },
  errorBanner: {
    background: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.2)',
    color: '#f87171',
    padding: '16px',
    marginBottom: '24px',
    borderRadius: '10px'
  },
  // Loading & Empty state styles
  loadingWrapper: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center' as const,
    flexGrow: 1,
    gap: '16px',
    color: 'var(--text-muted)'
  },
  spinner: {
    width: '45px',
    height: '45px',
    border: '4px stroke transparent',
    borderTop: '4px solid var(--primary)',
    borderRight: '4px solid var(--secondary)',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite'
  },
  emptyResults: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center' as const,
    flexGrow: 1,
    color: 'var(--text-muted)',
    gap: '12px',
    padding: '40px 20px'
  },
  visualIcon: {
    fontSize: '3.5rem',
    background: 'linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    marginBottom: '12px',
    animation: 'pulse 2s infinite ease-in-out'
  },
  // Result styles
  resultsWrapper: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '24px'
  },
  resultsHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid var(--border-color)',
    paddingBottom: '16px',
    flexWrap: 'wrap' as const,
    gap: '12px'
  },
  scoreSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '24px',
    background: 'rgba(255, 255, 255, 0.02)',
    padding: '18px',
    borderRadius: '12px',
    border: '1px solid rgba(255, 255, 255, 0.03)'
  },
  dialContainer: {
    position: 'relative' as const,
    width: '110px',
    height: '110px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  dialText: {
    position: 'absolute' as const,
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center' as const
  },
  scoreSummary: {
    flexGrow: 1,
    flexShrink: 1
  },
  skillsContainer: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '18px'
  },
  skillBox: {
    background: 'rgba(0, 0, 0, 0.15)',
    padding: '16px',
    borderRadius: '10px',
    border: '1px solid rgba(255, 255, 255, 0.02)',
    height: '100%'
  },
  tagCloud: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    gap: '6px'
  },
  matchedTag: {
    background: 'rgba(16, 185, 129, 0.12)',
    color: '#34d399',
    border: '1px solid rgba(16, 185, 129, 0.25)',
    borderRadius: '20px',
    padding: '3px 9px',
    fontSize: '0.78rem',
    fontWeight: '500'
  },
  missingTag: {
    background: 'rgba(239, 68, 68, 0.12)',
    color: '#f87171',
    border: '1px solid rgba(239, 68, 68, 0.25)',
    borderRadius: '20px',
    padding: '3px 9px',
    fontSize: '0.78rem',
    fontWeight: '500'
  },
  noDataText: {
    fontSize: '0.82rem',
    color: 'var(--text-muted)'
  },
  recBox: {
    borderTop: '1px solid var(--border-color)',
    paddingTop: '20px'
  },
  recText: {
    fontSize: '0.88rem',
    color: '#d1d5db',
    lineHeight: '1.6',
    whiteSpace: 'pre-wrap' as const
  },
  // Modal Style
  dialog: {
    background: '#130f25',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '16px',
    padding: '0',
    maxWidth: '480px',
    width: '90%',
    boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
    margin: 'auto',
    color: 'var(--text-main)',
    overflow: 'hidden'
  },
  dialogContent: {
    padding: '28px'
  },
  dialogHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
    paddingBottom: '10px'
  },
  dialogCloseBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--text-muted)',
    fontSize: '1.8rem',
    cursor: 'pointer',
    outline: 'none'
  },
  dialogForm: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '14px'
  },
  dialogButtons: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
    marginTop: '20px',
    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
    paddingTop: '14px'
  }
};
export default QuickScan;
