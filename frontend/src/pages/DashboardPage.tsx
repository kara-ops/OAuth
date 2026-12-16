import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Monitor,
  Smartphone,
  User as UserIcon,
} from 'lucide-react';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { IdentityBadge } from '../components/IdentityBadge';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/apiClient';
import { extractErrorMessage } from '../utils/identity';

type DashboardTab = 'overview' | 'security' | 'sessions';

interface SessionItem {
  last_seen?: string | number;
  device_type?: string;
  device_name?: string;
}

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');

  // Sessions state
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passStatus, setPassStatus] = useState<{
    type: 'idle' | 'success' | 'error';
    msg: string;
  }>({ type: 'idle', msg: '' });
  const [passLoading, setPassLoading] = useState(false);

  // Add password state (for Google OAuth users)
  const [addPasswordText, setAddPasswordText] = useState('');
  const [addPassStatus, setAddPassStatus] = useState<{
    type: 'idle' | 'success' | 'error';
    msg: string;
  }>({ type: 'idle', msg: '' });
  const [addPassLoading, setAddPassLoading] = useState(false);

  useEffect(() => {
    if (activeTab !== 'sessions' || sessionsLoaded) return;

    const fetchSessions = async () => {
      setLoadingSessions(true);
      try {
        const res = await apiClient.get('/auth/get-session');
        if (res.data && Array.isArray(res.data.last_seen)) {
          const formatted: SessionItem[] = res.data.last_seen.map(
            (lastSeen: string | number, i: number) => ({
              last_seen: lastSeen,
              device_type: res.data.device_type?.[i],
              device_name: res.data.device_name?.[i],
            })
          );
          setSessions(formatted);
        } else if (Array.isArray(res.data)) {
          setSessions(res.data);
        } else if (res.data) {
          setSessions([res.data]);
        }
      } catch (err: unknown) {
        console.error('Failed to fetch sessions', err);
        setSessions([]);
      } finally {
        setLoadingSessions(false);
        setSessionsLoaded(true);
      }
    };

    fetchSessions();
  }, [activeTab, sessionsLoaded]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassLoading(true);
    setPassStatus({ type: 'idle', msg: '' });
    try {
      await apiClient.patch('/auth/reset-password', {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setPassStatus({ type: 'success', msg: 'Password updated successfully.' });
      setCurrentPassword('');
      setNewPassword('');
    } catch (err: unknown) {
      setPassStatus({
        type: 'error',
        msg: extractErrorMessage(err, 'Failed to update password.'),
      });
    } finally {
      setPassLoading(false);
    }
  };

  const handleAddPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddPassLoading(true);
    setAddPassStatus({ type: 'idle', msg: '' });
    try {
      await apiClient.post('/auth/add-password', {
        new_password: addPasswordText,
      });
      setAddPassStatus({ type: 'success', msg: 'Password added to your account.' });
      setAddPasswordText('');
    } catch (err: unknown) {
      setAddPassStatus({
        type: 'error',
        msg: extractErrorMessage(err, 'Failed to add password.'),
      });
    } finally {
      setAddPassLoading(false);
    }
  };

  const initial = (user?.username?.[0] || user?.email?.[0] || 'U').toUpperCase();

  const formatLastSeen = (value?: string | number): string => {
    if (!value) return 'Unknown';
    try {
      const timestamp = typeof value === 'number' && value < 1e12 ? value * 1000 : value;
      return new Date(timestamp).toLocaleString();
    } catch {
      return String(value);
    }
  };

  return (
    <div className="dashboard-container">
      {/* Hero Identity Banner */}
      <section className="identity-hero-card" aria-label="Account identity">
        <div className="identity-hero-left">
          <div className="avatar-circle" aria-hidden="true">
            {user?.avatarUrl ? (
              <img src={user.avatarUrl} alt={user.username} />
            ) : (
              <span>{initial}</span>
            )}
          </div>

          <div className="identity-hero-meta">
            <div>
              <IdentityBadge
                username={user?.username}
                code={user?.discriminatorCode}
                size="lg"
                copyable
              />
            </div>

            <div className="identity-submeta">
              <span>{user?.email}</span>
              <span
                className={`status-pill ${user?.isActive ? 'status-pill--active' : 'status-pill--inactive'}`}
              >
                <span className="status-dot" />
                {user?.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Navigation Tabs */}
      <div className="tabs-bar" role="tablist" aria-label="Account sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          className={`tab-btn ${activeTab === 'overview' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          <UserIcon size={15} />
          <span>Overview</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'security'}
          className={`tab-btn ${activeTab === 'security' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('security')}
        >
          <KeyRound size={15} />
          <span>Security</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'sessions'}
          className={`tab-btn ${activeTab === 'sessions' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('sessions')}
        >
          <Monitor size={15} />
          <span>Sessions</span>
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <section className="section-card">
          <h2 className="section-heading">Identity &amp; Profile</h2>
          <p className="section-desc">
            Your username is yours to choose freely — paired with a 5-character discriminator code
            to keep your handle distinct.
          </p>

          <div className="detail-grid">
            <div className="detail-box">
              <p className="detail-box-label">Username</p>
              <p className="detail-box-value" style={{ fontWeight: 700, fontSize: '1.125rem' }}>
                {user?.username || '—'}
              </p>
            </div>

            <div className="detail-box">
              <p className="detail-box-label">Discriminator Code</p>
              <p
                className="detail-box-value"
                style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}
              >
                {user?.discriminatorCode || '—'}
              </p>
            </div>

            <div className="detail-box">
              <p className="detail-box-label">Email Address</p>
              <p className="detail-box-value">{user?.email || '—'}</p>
            </div>

            <div className="detail-box">
              <p className="detail-box-label">Account Status</p>
              <p className="detail-box-value">{user?.isActive ? 'Active' : 'Inactive'}</p>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'security' && (
        <div className="security-grid">
          <section className="section-card">
            <h2 className="section-heading">Change password</h2>
            <p className="section-desc">
              Update your existing password for email and password sign-in.
            </p>

            <form
              onSubmit={handlePasswordChange}
              className="form-stack"
              style={{ maxWidth: '400px', marginTop: '1.25rem' }}
            >
              <Input
                label="Current password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                autoComplete="current-password"
                placeholder="••••••••"
              />

              <Input
                label="New password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                hint="Min. 8 characters"
                autoComplete="new-password"
                placeholder="••••••••"
              />

              {passStatus.type !== 'idle' && (
                <div
                  className={`alert ${passStatus.type === 'success' ? 'alert-success' : 'alert-error'}`}
                  role="alert"
                >
                  {passStatus.type === 'success' ? (
                    <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
                  ) : (
                    <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
                  )}
                  <span>{passStatus.msg}</span>
                </div>
              )}

              <div>
                <Button type="submit" isLoading={passLoading}>
                  Update password
                </Button>
              </div>
            </form>
          </section>

          <section className="section-card">
            <h2 className="section-heading">Set a local password</h2>
            <p className="section-desc">
              If you created your account with Google, add a password to also sign in with email.
            </p>

            <form
              onSubmit={handleAddPassword}
              className="form-stack"
              style={{ maxWidth: '400px', marginTop: '1.25rem' }}
            >
              <Input
                label="New password"
                type="password"
                value={addPasswordText}
                onChange={(e) => setAddPasswordText(e.target.value)}
                required
                minLength={8}
                hint="Min. 8 characters"
                autoComplete="new-password"
                placeholder="••••••••"
              />

              {addPassStatus.type !== 'idle' && (
                <div
                  className={`alert ${addPassStatus.type === 'success' ? 'alert-success' : 'alert-error'}`}
                  role="alert"
                >
                  {addPassStatus.type === 'success' ? (
                    <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
                  ) : (
                    <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
                  )}
                  <span>{addPassStatus.msg}</span>
                </div>
              )}

              <div>
                <Button type="submit" variant="outline" isLoading={addPassLoading}>
                  Add password
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}

      {activeTab === 'sessions' && (
        <section className="section-card">
          <h2 className="section-heading">Active sessions</h2>
          <p className="section-desc">Devices currently authenticated with your account.</p>

          {loadingSessions ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '2.5rem 0' }}>
              <Loader2 className="animate-spin" size={24} />
            </div>
          ) : sessions.length > 0 ? (
            <div className="session-list">
              {sessions.map((session, index) => {
                const isMobile =
                  session.device_type?.toLowerCase().includes('mobile') ||
                  session.device_type?.toLowerCase() === 'phone';
                const deviceName = session.device_name || session.device_type || 'Unknown device';

                return (
                  <div key={`${deviceName}-${index}`} className="session-row">
                    <div className="session-row-left">
                      <div className="session-icon-box" aria-hidden="true">
                        {isMobile ? <Smartphone size={18} /> : <Monitor size={18} />}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <p
                          style={{
                            fontSize: '0.875rem',
                            fontWeight: 500,
                            color: 'var(--text-primary)',
                          }}
                        >
                          {deviceName}
                        </p>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          Last seen {formatLastSeen(session.last_seen)}
                        </p>
                      </div>
                    </div>

                    <span className="status-pill status-pill--active">
                      <span className="status-dot" />
                      Active
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">No active sessions found.</div>
          )}
        </section>
      )}
    </div>
  );
};
