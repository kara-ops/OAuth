import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { IdentityInput } from '../components/IdentityInput';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/apiClient';
import {
  extractErrorMessage,
  formatDiscriminatorCode,
  generateDiscriminatorTag,
  isValidDiscriminatorCode,
} from '../utils/identity';

export const OnboardingPage: React.FC = () => {
  const [username, setUsername] = useState('');
  const [tag, setTag] = useState(() => generateDiscriminatorTag());
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanUsername = username.trim();
    const formattedCode = formatDiscriminatorCode(tag);

    if (cleanUsername.length < 1 || cleanUsername.length > 15) {
      setError('Username must be between 1 and 15 characters.');
      return;
    }

    if (!isValidDiscriminatorCode(formattedCode)) {
      setError('Code must be 4 lowercase letters or numbers (e.g. #a7k2).');
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient.post('/auth/onboarding', {
        username: cleanUsername,
        code: formattedCode,
      });

      const accessToken: string | undefined = res.data?.access_token ?? res.data?.access;
      if (!accessToken) {
        setError('Sign-up completed, but no access token was returned by the server.');
        return;
      }

      await login(accessToken);
      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      setError(
        extractErrorMessage(err, 'Could not complete onboarding. Your session may have expired.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-stage">
      <Card>
        <div className="auth-header">
          <div style={{ marginBottom: '0.75rem' }}>
            <span className="status-pill">
              <svg
                viewBox="0 0 24 24"
                width="13"
                height="13"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
              <span>Google connected</span>
            </span>
          </div>

          <h1 className="auth-title">Choose your identity</h1>
          <p className="auth-subtitle">
            Pick any username you want. Your 5-character code keeps it distinct.
          </p>
        </div>

        <form onSubmit={handleCompleteOnboarding} className="form-stack">
          <IdentityInput
            username={username}
            tag={tag}
            onUsernameChange={setUsername}
            onTagChange={setTag}
            autoFocus
          />

          {error && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" fullWidth isLoading={loading}>
            Finish sign up
          </Button>
        </form>

        <p className="auth-footer">
          Session expired? <Link to="/login">Back to sign in</Link>
        </p>
      </Card>
    </div>
  );
};
