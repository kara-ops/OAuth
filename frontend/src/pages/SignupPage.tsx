import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { IdentityInput } from '../components/IdentityInput';
import { GoogleAuthButton } from '../components/GoogleAuthButton';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/apiClient';
import {
  extractErrorMessage,
  formatDiscriminatorCode,
  generateDiscriminatorTag,
  isValidDiscriminatorCode,
} from '../utils/identity';

export const SignupPage: React.FC = () => {
  const [username, setUsername] = useState('');
  const [tag, setTag] = useState(() => generateDiscriminatorTag());
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSignup = async (e: React.FormEvent) => {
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

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient.post('/auth/create-user', {
        username: cleanUsername,
        code: formattedCode,
        email: email.trim(),
        password,
      });
      await login(res.data.access_token);
      navigate('/dashboard');
    } catch (err: unknown) {
      setError(extractErrorMessage(err, 'Could not create account. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-stage">
      <Card>
        <div className="auth-header">
          <h1 className="auth-title">Create your account</h1>
          <p className="auth-subtitle">
            Claim any username you want. Your 5-character code keeps it unique.
          </p>
        </div>

        <form onSubmit={handleSignup} className="form-stack">
          <IdentityInput
            username={username}
            tag={tag}
            onUsernameChange={setUsername}
            onTagChange={setTag}
            autoFocus
          />

          <Input
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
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
            Create account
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
