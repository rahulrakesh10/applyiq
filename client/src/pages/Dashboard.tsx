import React, { useState, useEffect } from 'react';
import { Kanban } from './Kanban';
import { Resumes } from './Resumes';
import { QuickScan } from './QuickScan';
import { ReferralAI } from './ReferralAI';
import { ApplicationDetails } from './ApplicationDetails';
import { apiRequest } from '../utils/api';

interface DashboardProps {
  user: { id: string; email: string };
  onLogout: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ user, onLogout }) => {
  const [activeMenu, setActiveMenu] = useState<'board' | 'resumes' | 'scan' | 'referral'>('board');
  const [selectedApplication, setSelectedApplication] = useState<any>(null);
  const [resumes, setResumes] = useState<any[]>([]);

  useEffect(() => {
    fetchResumes();
  }, []);

  const fetchResumes = async () => {
    try {
      const data = await apiRequest('/resumes');
      setResumes(data);
    } catch (err) {
      console.error('Failed to load resumes for dashboard link:', err);
    }
  };

  const handleSelectApplication = (app: any) => {
    setSelectedApplication(app);
  };

  const handleBackToBoard = () => {
    setSelectedApplication(null);
    fetchResumes(); // refresh list to ensure latest data
  };

  const handleSaveSuccess = () => {
    setActiveMenu('board');
    setSelectedApplication(null);
    fetchResumes();
  };

  return (
    <div style={styles.container}>
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div style={styles.logoSection}>
          <h2 style={styles.logoText}>ApplyIQ</h2>
          <span style={styles.divider}></span>
        </div>

        <nav style={styles.navMenu}>
          <button 
            style={{ 
              ...styles.navItem, 
              background: activeMenu === 'board' ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
              color: activeMenu === 'board' ? '#ffffff' : 'var(--text-muted)'
            }}
            onClick={() => {
              setActiveMenu('board');
              setSelectedApplication(null);
            }}
          >
            <span style={styles.navIcon}>📋</span> Applications
          </button>
          
          <button 
            style={{ 
              ...styles.navItem, 
              background: activeMenu === 'resumes' ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
              color: activeMenu === 'resumes' ? '#ffffff' : 'var(--text-muted)'
            }}
            onClick={() => {
              setActiveMenu('resumes');
              setSelectedApplication(null);
            }}
          >
            <span style={styles.navIcon}>📄</span> Resumes
          </button>

          <button 
            style={{ 
              ...styles.navItem, 
              background: activeMenu === 'scan' ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
              color: activeMenu === 'scan' ? '#ffffff' : 'var(--text-muted)'
            }}
            onClick={() => {
              setActiveMenu('scan');
              setSelectedApplication(null);
            }}
          >
            <span style={styles.navIcon}>🔍</span> Quick Scan
          </button>

          <button 
            style={{ 
              ...styles.navItem, 
              background: activeMenu === 'referral' ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
              color: activeMenu === 'referral' ? '#ffffff' : 'var(--text-muted)'
            }}
            onClick={() => {
              setActiveMenu('referral');
              setSelectedApplication(null);
            }}
          >
            <span style={styles.navIcon}>🤝</span> Referral AI
          </button>
        </nav>

        <div style={styles.userSection}>
          <div style={styles.userInfo}>
            <p style={styles.userLabel}>SIGNED IN AS</p>
            <p style={styles.userEmail} title={user.email}>{user.email}</p>
          </div>
          <button className="btn btn-secondary" style={styles.logoutBtn} onClick={onLogout}>
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="main-content">
        {selectedApplication ? (
          <ApplicationDetails 
            applicationId={selectedApplication.id} 
            onBack={handleBackToBoard} 
            resumes={resumes}
          />
        ) : activeMenu === 'board' ? (
          <Kanban onSelectApplication={handleSelectApplication} />
        ) : activeMenu === 'resumes' ? (
          <Resumes />
        ) : activeMenu === 'scan' ? (
          <QuickScan resumes={resumes} onSaveSuccess={handleSaveSuccess} />
        ) : (
          <ReferralAI resumes={resumes} />
        )}
      </main>
    </div>
  );
};

const styles = {
  container: {
    display: 'flex',
    minHeight: '100vh'
  },
  logoSection: {
    marginBottom: '36px',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '8px'
  },
  logoText: {
    fontSize: '1.6rem',
    fontWeight: '700',
    background: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    letterSpacing: '-0.03em'
  },
  divider: {
    height: '1px',
    width: '40px',
    background: 'var(--primary)',
    display: 'block'
  },
  navMenu: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '8px',
    flexGrow: 1
  },
  navItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px 16px',
    border: 'none',
    borderRadius: '10px',
    fontSize: '0.98rem',
    fontWeight: '550',
    cursor: 'pointer',
    textAlign: 'left' as const,
    transition: 'all 0.2s ease',
    outline: 'none',
    width: '100%'
  },
  navIcon: {
    fontSize: '1.1rem'
  },
  userSection: {
    marginTop: 'auto',
    borderTop: '1px solid var(--border-color)',
    paddingTop: '20px',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '12px'
  },
  userInfo: {
    overflow: 'hidden'
  },
  userLabel: {
    fontSize: '0.7rem',
    fontWeight: '600',
    letterSpacing: '0.05em',
    color: 'var(--text-muted)',
    marginBottom: '2px'
  },
  userEmail: {
    fontSize: '0.85rem',
    fontWeight: '500',
    color: '#ffffff',
    textOverflow: 'ellipsis',
    overflow: 'hidden',
    whiteSpace: 'nowrap' as const
  },
  logoutBtn: {
    padding: '10px',
    fontSize: '0.85rem',
    width: '100%'
  }
};
export default Dashboard;
