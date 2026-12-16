import React, { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const OAuthCallback: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();

  useEffect(() => {
    const token = searchParams.get('access_token');

    if (!token) {
      navigate('/login', { replace: true });
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        await login(token);
        navigate('/dashboard', { replace: true });
      } catch (error) {
        console.error('Failed to login with OAuth token', error);
        navigate('/login', { replace: true });
      }
    }, 80);

    return () => window.clearTimeout(timer);
  }, [searchParams, navigate, login]);

  return (
    <div className="loading-stage">
      <Loader2 className="animate-spin" size={28} />
      <p className="loading-title">Completing sign-in…</p>
      <p className="loading-sub">Verifying your Google session and loading your identity.</p>
    </div>
  );
};
