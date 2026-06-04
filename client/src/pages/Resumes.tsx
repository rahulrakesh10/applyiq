import React, { useState, useEffect } from 'react';
import { apiRequest } from '../utils/api';

export const Resumes: React.FC = () => {
  const [resumes, setResumes] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  useEffect(() => {
    fetchResumes();
  }, []);

  const fetchResumes = async () => {
    try {
      const data = await apiRequest('/resumes');
      setResumes(data);
    } catch (err: any) {
      console.error(err);
      setError('Failed to fetch resumes');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const newResume = await apiRequest('/resumes', {
        method: 'POST',
        body: JSON.stringify({ title, content })
      });
      setSuccess('Resume created successfully!');
      setTitle('');
      setContent('');
      setResumes([newResume, ...resumes]);
    } catch (err: any) {
      setError(err.message || 'Failed to save resume');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this resume?')) return;
    setError(null);
    setSuccess(null);
    
    try {
      await apiRequest(`/resumes/${id}`, { method: 'DELETE' });
      setResumes(resumes.filter((r) => r.id !== id));
      setSuccess('Resume deleted successfully.');
    } catch (err: any) {
      setError(err.message || 'Failed to delete resume');
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const processFile = (file: File) => {
    const isTxt = file.type === 'text/plain' || file.name.endsWith('.txt');
    const isMd = file.name.endsWith('.md');
    const isTex = file.name.endsWith('.tex');
    
    if (!isTxt && !isMd && !isTex) {
      setError('Only .txt, .md, or .tex plain text files are supported for parsing');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      setContent(text);
      if (!title) {
        // Prefill title with filename without extension
        const nameWithoutExt = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
        setTitle(nameWithoutExt);
      }
      setSuccess(`Successfully loaded text from ${file.name}`);
    };
    reader.onerror = () => {
      setError('Failed to read file');
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  return (
    <div className="animate-fade-in" style={styles.container}>
      <div style={styles.pageHeader}>
        <h1>Manage Resumes</h1>
        <p>Paste or upload your base resumes to use for ATS scoring and tailoring.</p>
      </div>

      {error && <div className="glass-panel" style={styles.errorBanner}>{error}</div>}
      {success && <div className="glass-panel" style={styles.successBanner}>{success}</div>}

      <div style={styles.contentGrid}>
        {/* Create Resume Panel */}
        <div className="glass-panel" style={styles.createPanel}>
          <h2 style={styles.panelTitle}>Add New Resume</h2>
          
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="resume-title">Resume Title</label>
              <input
                id="resume-title"
                type="text"
                className="form-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Senior Software Engineer - General"
                required
              />
            </div>

            {/* Drag & Drop File Zone */}
            <div 
              style={{
                ...styles.dropZone,
                borderColor: dragActive ? 'var(--primary)' : 'var(--border-color)',
                background: dragActive ? 'rgba(99, 102, 241, 0.05)' : 'rgba(255, 255, 255, 0.01)'
              }}
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
            >
              <p style={{ margin: '0 0 10px 0', fontSize: '0.95rem' }}>
                Drag & Drop a <strong>.txt</strong>, <strong>.md</strong>, or <strong>.tex</strong> file here, or
              </p>
              <label className="btn btn-secondary" style={styles.fileLabel}>
                Choose File
                <input
                  type="file"
                  accept=".txt,.md,.tex"
                  style={{ display: 'none' }}
                  onChange={handleFileChange}
                />
              </label>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="resume-content">Resume Text Content</label>
              <textarea
                id="resume-content"
                className="form-textarea"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Paste the full text of your resume here..."
                style={styles.textarea}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              {loading ? 'Saving...' : 'Save Resume'}
            </button>
          </form>
        </div>

        {/* List Resumes Panel */}
        <div style={styles.listPanel}>
          <h2 style={styles.panelTitle}>Your Saved Resumes ({resumes.length})</h2>
          
          {resumes.length === 0 ? (
            <div className="glass-panel" style={styles.emptyState}>
              <p>No resumes saved yet. Use the form on the left to add one.</p>
            </div>
          ) : (
            <div style={styles.resumesList}>
              {resumes.map((resume) => (
                <div key={resume.id} className="glass-panel" style={styles.resumeCard}>
                  <div style={styles.resumeCardHeader}>
                    <div>
                      <h3 style={styles.resumeTitle}>{resume.title}</h3>
                      <p style={styles.resumeDate}>
                        Added on {new Date(resume.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <button 
                      className="btn btn-danger" 
                      style={styles.deleteBtn}
                      onClick={() => handleDelete(resume.id)}
                    >
                      Delete
                    </button>
                  </div>
                  <details style={styles.details}>
                    <summary style={styles.summary}>View Full Text</summary>
                    <pre style={styles.pre}>{resume.content}</pre>
                  </details>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const styles = {
  container: {
    maxWidth: '1200px',
    margin: '0 auto'
  },
  pageHeader: {
    marginBottom: '32px'
  },
  contentGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '30px',
    alignItems: 'start'
  },
  createPanel: {
    padding: '30px'
  },
  listPanel: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '20px'
  },
  panelTitle: {
    fontSize: '1.4rem',
    marginBottom: '20px'
  },
  textarea: {
    minHeight: '220px',
    fontSize: '0.85rem',
    fontFamily: 'monospace'
  },
  dropZone: {
    border: '2px dashed var(--border-color)',
    borderRadius: '8px',
    padding: '24px',
    textAlign: 'center' as const,
    marginBottom: '20px',
    transition: 'all 0.2s ease'
  },
  fileLabel: {
    padding: '6px 12px',
    fontSize: '0.85rem',
    cursor: 'pointer'
  },
  emptyState: {
    padding: '40px',
    textAlign: 'center' as const
  },
  resumesList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '20px'
  },
  resumeCard: {
    padding: '20px',
    transition: 'transform 0.2s ease'
  },
  resumeCardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '15px'
  },
  resumeTitle: {
    fontSize: '1.15rem',
    fontWeight: '600'
  },
  resumeDate: {
    fontSize: '0.8rem',
    color: '#9ca3af',
    marginTop: '4px'
  },
  deleteBtn: {
    padding: '6px 12px',
    fontSize: '0.8rem'
  },
  details: {
    marginTop: '10px'
  },
  summary: {
    cursor: 'pointer',
    color: '#6366f1',
    fontWeight: '500',
    fontSize: '0.9rem',
    outline: 'none',
    userSelect: 'none' as const
  },
  pre: {
    marginTop: '10px',
    padding: '12px',
    background: 'rgba(0,0,0,0.3)',
    border: '1px solid rgba(255,255,255,0.05)',
    borderRadius: '6px',
    maxHeight: '200px',
    overflowY: 'auto' as const,
    whiteSpace: 'pre-wrap' as const,
    fontFamily: 'monospace',
    fontSize: '0.8rem',
    color: '#d1d5db'
  },
  errorBanner: {
    background: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.2)',
    color: '#f87171',
    padding: '16px',
    marginBottom: '24px',
    borderRadius: '10px'
  },
  successBanner: {
    background: 'rgba(16, 185, 129, 0.1)',
    border: '1px solid rgba(16, 185, 129, 0.2)',
    color: '#34d399',
    padding: '16px',
    marginBottom: '24px',
    borderRadius: '10px'
  }
};
export default Resumes;
