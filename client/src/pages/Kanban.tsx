import React, { useState, useEffect, useRef } from 'react';
import { apiRequest } from '../utils/api';

interface KanbanProps {
  onSelectApplication: (app: any) => void;
}

export const Kanban: React.FC<KanbanProps> = ({ onSelectApplication }) => {
  const [applications, setApplications] = useState<any[]>([]);
  const [resumes, setResumes] = useState<any[]>([]);
  
  // New application form states
  const [companyName, setCompanyName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [status, setStatus] = useState('WISHLIST');
  const [resumeId, setResumeId] = useState('');
  
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  
  const dialogRef = useRef<HTMLDialogElement>(null);

  const statuses = [
    { id: 'WISHLIST', label: 'Wishlist', color: '#a855f7' },
    { id: 'APPLIED', label: 'Applied', color: '#3b82f6' },
    { id: 'INTERVIEW', label: 'Interview', color: '#f59e0b' },
    { id: 'OFFER', label: 'Offer', color: '#10b981' },
    { id: 'REJECTED', label: 'Rejected', color: '#ef4444' }
  ];

  useEffect(() => {
    fetchData();
    setupDialogFallback();
  }, []);

  const fetchData = async () => {
    try {
      const apps = await apiRequest('/applications');
      const res = await apiRequest('/resumes');
      setApplications(apps);
      setResumes(res);
    } catch (err: any) {
      console.error(err);
      setError('Failed to fetch applications or resumes');
    }
  };

  const setupDialogFallback = () => {
    const dialog = dialogRef.current;
    if (dialog && !('closedBy' in HTMLDialogElement.prototype)) {
      dialog.addEventListener('click', (event) => {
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
      });
    }
  };

  const openDialog = () => {
    dialogRef.current?.showModal();
  };

  const closeDialog = () => {
    dialogRef.current?.close();
    resetForm();
  };

  const resetForm = () => {
    setCompanyName('');
    setJobTitle('');
    setJobDescription('');
    setStatus('WISHLIST');
    setResumeId('');
  };

  const handleCreateApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const payload = {
        companyName,
        jobTitle,
        jobDescription: jobDescription || null,
        status,
        resumeId: resumeId || null
      };

      const newApp = await apiRequest('/applications', {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      setApplications([newApp, ...applications]);
      closeDialog();
    } catch (err: any) {
      setError(err.message || 'Failed to create application');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (appId: string, newStatus: string) => {
    try {
      const updated = await apiRequest(`/applications/${appId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus })
      });

      setApplications(applications.map(app => app.id === appId ? { ...app, status: updated.status } : app));
    } catch (err: any) {
      console.error(err);
      alert('Failed to update status: ' + err.message);
    }
  };

  const handleDeleteApplication = async (appId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this application?')) return;

    try {
      await apiRequest(`/applications/${appId}`, {
        method: 'DELETE'
      });
      setApplications(applications.filter(app => app.id !== appId));
    } catch (err: any) {
      console.error(err);
      alert('Failed to delete application: ' + err.message);
    }
  };

  const getScoreBadgeColor = (score: number) => {
    if (score >= 80) return 'var(--success)';
    if (score >= 50) return 'var(--warning)';
    return 'var(--danger)';
  };

  return (
    <div className="animate-fade-in" style={styles.container}>
      <div style={styles.header}>
        <div>
          <h1>Application Tracker</h1>
          <p>Organize your job search and boost metrics using integrated AI tools.</p>
        </div>
        <button className="btn btn-primary" onClick={openDialog}>
          + Add Application
        </button>
      </div>

      {error && <div className="glass-panel" style={styles.errorBanner}>{error}</div>}

      {/* Kanban Board Layout */}
      <div style={styles.board}>
        {statuses.map((col) => {
          const colApps = applications.filter(app => app.status === col.id);
          
          return (
            <div key={col.id} style={styles.column}>
              <div style={{ ...styles.columnHeader, borderTopColor: col.color }}>
                <h3 style={styles.columnTitle}>
                  {col.label} 
                  <span style={styles.cardCount}>{colApps.length}</span>
                </h3>
              </div>

              <div style={styles.cardsContainer}>
                {colApps.map((app) => {
                  const latestScore = app.atsAnalyses && app.atsAnalyses[0] ? app.atsAnalyses[0].score : null;
                  
                  return (
                    <div 
                      key={app.id} 
                      className="glass-panel" 
                      style={styles.card}
                      onClick={() => onSelectApplication(app)}
                    >
                      <div style={styles.cardHeader}>
                        <h4 style={styles.cardJobTitle}>{app.jobTitle}</h4>
                        <span 
                          style={styles.deleteIcon} 
                          onClick={(e) => handleDeleteApplication(app.id, e)}
                          title="Delete application"
                        >
                          &times;
                        </span>
                      </div>
                      <p style={styles.cardCompany}>{app.companyName}</p>

                      <div style={styles.cardFooter}>
                        {latestScore !== null ? (
                          <div 
                            style={{ 
                              ...styles.scoreBadge, 
                              background: getScoreBadgeColor(latestScore) + '1c',
                              color: getScoreBadgeColor(latestScore),
                              borderColor: getScoreBadgeColor(latestScore) + '50'
                            }}
                          >
                            ATS: {latestScore}%
                          </div>
                        ) : (
                          <div style={styles.noScoreBadge}>No AI score</div>
                        )}

                        <select
                          value={app.status}
                          onChange={(e) => {
                            e.stopPropagation();
                            handleStatusChange(app.id, e.target.value);
                          }}
                          onClick={(e) => e.stopPropagation()}
                          style={styles.quickSelect}
                        >
                          {statuses.map(s => (
                            <option key={s.id} value={s.id}>{s.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })}

                {colApps.length === 0 && (
                  <div style={styles.emptyColumn}>
                    Drop jobs here
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* HTML5 Modal Dialog */}
      <dialog 
        ref={dialogRef} 
        id="addAppDialog" 
        closedby="any" 
        style={styles.dialog}
      >
        <div style={styles.dialogContent}>
          <div style={styles.dialogHeader}>
            <h2>Add Job Application</h2>
            <button style={styles.dialogCloseBtn} onClick={closeDialog}>&times;</button>
          </div>

          <form onSubmit={handleCreateApplication} style={styles.dialogForm}>
            <div className="form-group">
              <label className="form-label" htmlFor="company-name">Company Name *</label>
              <input
                id="company-name"
                type="text"
                className="form-input"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Google"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="job-title">Job Title *</label>
              <input
                id="job-title"
                type="text"
                className="form-input"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Software Engineer"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="job-status">Initial Status</label>
              <select
                id="job-status"
                className="form-select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {statuses.map(s => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="link-resume">Link Base Resume</label>
              <select
                id="link-resume"
                className="form-select"
                value={resumeId}
                onChange={(e) => setResumeId(e.target.value)}
              >
                <option value="">-- Select a Resume --</option>
                {resumes.map(r => (
                  <option key={r.id} value={r.id}>{r.title}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="job-desc">Job Description</label>
              <textarea
                id="job-desc"
                className="form-textarea"
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the full job description here. Required for ATS scoring and resume tailoring."
                style={styles.dialogTextarea}
              />
            </div>

            <div style={styles.dialogButtons}>
              <button type="button" className="btn btn-secondary" onClick={closeDialog}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Creating...' : 'Create'}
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
    width: '100%'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '32px'
  },
  errorBanner: {
    background: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.2)',
    color: '#f87171',
    padding: '16px',
    marginBottom: '24px',
    borderRadius: '10px'
  },
  board: {
    display: 'grid',
    gridTemplateColumns: 'repeat(5, 1fr)',
    gap: '16px',
    alignItems: 'start'
  },
  column: {
    background: 'rgba(15, 11, 28, 0.5)',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    padding: '12px',
    minHeight: '650px',
    display: 'flex',
    flexDirection: 'column' as const
  },
  columnHeader: {
    borderTop: '3px solid transparent',
    paddingTop: '8px',
    marginBottom: '16px',
    borderRadius: '2px'
  },
  columnTitle: {
    fontSize: '1.05rem',
    fontWeight: '600',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  cardCount: {
    background: 'rgba(255, 255, 255, 0.08)',
    padding: '2px 8px',
    borderRadius: '10px',
    fontSize: '0.8rem',
    color: 'var(--text-muted)'
  },
  cardsContainer: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '12px',
    flexGrow: 1,
    overflowY: 'auto' as const,
    maxHeight: '600px'
  },
  card: {
    padding: '16px',
    cursor: 'pointer',
    position: 'relative' as const,
    transition: 'transform 0.2s ease, border-color 0.2s ease',
    '&:hover': {
      transform: 'translateY(-2px)',
      borderColor: 'rgba(255, 255, 255, 0.15)'
    }
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: '4px'
  },
  cardJobTitle: {
    fontSize: '0.98rem',
    fontWeight: '600',
    paddingRight: '16px',
    color: '#ffffff'
  },
  deleteIcon: {
    cursor: 'pointer',
    color: 'var(--text-muted)',
    fontSize: '1.2rem',
    position: 'absolute' as const,
    right: '12px',
    top: '12px',
    width: '20px',
    height: '20px',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: '50%',
    transition: 'background 0.2s ease',
    '&:hover': {
      background: 'rgba(255,255,255,0.08)',
      color: '#ef4444'
    }
  },
  cardCompany: {
    fontSize: '0.85rem',
    color: 'var(--text-muted)',
    marginBottom: '16px'
  },
  cardFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '8px'
  },
  scoreBadge: {
    fontSize: '0.75rem',
    fontWeight: '600',
    padding: '4px 8px',
    borderRadius: '6px',
    border: '1px solid'
  },
  noScoreBadge: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
    background: 'rgba(255,255,255,0.04)',
    padding: '4px 8px',
    borderRadius: '6px',
    border: '1px solid rgba(255,255,255,0.05)'
  },
  quickSelect: {
    padding: '2px 6px',
    fontSize: '0.75rem',
    background: 'rgba(0,0,0,0.3)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '4px',
    color: '#ffffff',
    cursor: 'pointer',
    outline: 'none'
  },
  emptyColumn: {
    border: '2px dashed rgba(255, 255, 255, 0.03)',
    borderRadius: '8px',
    padding: '30px 10px',
    textAlign: 'center' as const,
    color: 'rgba(255,255,255,0.15)',
    fontSize: '0.85rem',
    margin: 'auto 0'
  },
  // Dialog Style
  dialog: {
    background: '#130f25',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '16px',
    padding: '0',
    maxWidth: '540px',
    width: '90%',
    boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
    margin: 'auto',
    color: 'var(--text-main)',
    overflow: 'hidden'
  },
  dialogContent: {
    padding: '32px'
  },
  dialogHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '24px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
    paddingBottom: '12px'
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
    flexDirection: 'column' as const
  },
  dialogTextarea: {
    minHeight: '100px'
  },
  dialogButtons: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
    marginTop: '24px',
    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
    paddingTop: '16px'
  }
};
export default Kanban;
