import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ShieldCheck } from 'lucide-react';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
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
import {
  deleteCookie,
  isValidOtpCode,
  ONBOARDING_COOKIE_NAME,
  sanitizeOtpCode,
} from '../utils/cookies';

interface OnboardingPageProps {
  mode?: 'oauth' | 'local';
}

export const OnboardingPage: React.FC<OnboardingPageProps> = ({ mode = 'oauth' }) => {
  const isLocal = mode === 'local';
  const [username, setUsername] = useState('');
  const [tag, setTag] = useState(() => generateDiscriminatorTag());
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanUsername = username.trim();
    if (cleanUsername.length < 1 || cleanUsername.length > 15) {
      setError('Username must be between 1 and 15 characters.');
      return;
    }

    const code = formatDiscriminatorCode(tag);
    if (!isValidDiscriminatorCode(code)) {
      setError('Choose a code with 4 lowercase letters or numbers.');
      return;
    }

    const cleanOtp = sanitizeOtpCode(otp);
    if (isLocal && !isValidOtpCode(cleanOtp)) {
      setError('Enter the 6-character verification code.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = isLocal ? '/auth/onboarding-signup-auth' : '/auth/onboarding-signup-oauth';
      const payload = isLocal
        ? { username: cleanUsername, code, otp: cleanOtp }
        : { username: cleanUsername, code };

      const res = await apiClient.post(endpoint, payload);

      const accessToken: string | undefined = res.data?.access_token ?? res.data?.access;
      if (!accessToken) {
        setError('Sign-up completed, but no access token was returned by the server.');
        return;
      }

      if (isLocal) {
        deleteCookie(ONBOARDING_COOKIE_NAME);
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
    <div className={`auth-stage ${isLocal ? 'auth-stage--wide' : ''}`.trim()}>
      <Card className={isLocal ? 'card--spacious' : ''}>
        <div className="auth-header">
          <div style={{ marginBottom: '0.875rem' }}>
            <span className="status-pill">
              {isLocal ? (
                <>
                  <ShieldCheck size={13} aria-hidden="true" />
                  <span>Email verification</span>
                </>
              ) : (
                <>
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
                </>
              )}
            </span>
          </div>

          <h1 className="auth-title">
            {isLocal ? 'Complete your sign up' : 'Choose your identity'}
          </h1>
          <p className="auth-subtitle">
            {isLocal
              ? 'Choose a username, pick a short code, and enter the verification code from the notification above.'
              : 'Choose the username and code people can use to find your profile.'}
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

          {isLocal && (
            <Input
              label="Verification code"
              hint="6-character code"
              type="text"
              value={otp}
              onChange={(e) => setOtp(sanitizeOtpCode(e.target.value))}
              maxLength={6}
              minLength={6}
              pattern="[A-Z0-9]{6}"
              required
              spellCheck={false}
              autoCapitalize="characters"
              autoComplete="one-time-code"
              placeholder="Enter 6-character code"
            />
          )}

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
          Session expired?{' '}
          <Link to={isLocal ? '/signup' : '/login'}>
            {isLocal ? 'Back to sign up' : 'Back to sign in'}
          </Link>
        </p>
      </Card>
    </div>
  );
};
