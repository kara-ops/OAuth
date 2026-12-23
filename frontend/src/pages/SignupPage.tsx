import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { GoogleAuthButton } from '../components/GoogleAuthButton';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../api/apiClient';
import { formatFastApiDetail } from '../utils/identity';

export const SignupPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    try {
      // redirect: 'manual' prevents cross-origin XHR/fetch redirect CORS failures while still committing Set-Cookie headers.
      const res = await fetch(`${API_URL}/auth/create-user`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        redirect: 'manual',
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) {
        navigate('/onboarding-signup-auth');
        return;
      }

      const data = (await res.json().catch(() => null)) as {
        access_token?: string;
        detail?: unknown;
      } | null;

      if (res.ok) {
        if (data?.access_token) {
          await login(data.access_token);
          navigate('/dashboard');
        } else {
          navigate('/onboarding-signup-auth');
        }
        return;
      }

      setError(formatFastApiDetail(data?.detail, 'Could not create account. Please try again.'));
    } catch {
      setError('Could not create account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-stage">
      <Card>
        <div className="auth-header">
          <h1 className="auth-title">Create your account</h1>
          <p className="auth-subtitle">Enter your email and password to get started.</p>
        </div>

        <form onSubmit={handleSignup} className="form-stack">
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
            autoComplete="email"
            placeholder="name@company.com"
          />

          <Input
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            maxLength={128}
            hint="Min. 8 characters"
            autoComplete="new-password"
            placeholder="••••••••"
          />

          {error && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" fullWidth isLoading={loading}>
            Continue
          </Button>
        </form>

        <div className="divider-row">
          <span className="divider-line" />
          <span className="divider-text">or</span>
          <span className="divider-line" />
        </div>

        <GoogleAuthButton />

        <p className="auth-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </Card>
    </div>
  );
};
