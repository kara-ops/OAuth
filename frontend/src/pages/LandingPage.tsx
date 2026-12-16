import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { useAuth } from '../context/AuthContext';

export const LandingPage: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="auth-stage">
      <Card>
        <div style={{ textAlign: 'center' }}>
          <div
            className="nav-logo-mark"
            style={{ width: '40px', height: '40px', margin: '0 auto 1rem', borderRadius: '10px' }}
          >
            <ShieldCheck size={20} />
          </div>
          <h1 className="auth-title">Identity &amp; Access</h1>
          <p className="auth-subtitle" style={{ marginBottom: '1.5rem' }}>
            Choose any username you want — distinguished by your 5-character code.
          </p>

          <div className="form-stack">
            {user ? (
              <Link to="/dashboard" style={{ textDecoration: 'none' }}>
                <Button fullWidth>Go to dashboard</Button>
              </Link>
            ) : (
              <>
                <Link to="/signup" style={{ textDecoration: 'none' }}>
                  <Button fullWidth>Create account</Button>
                </Link>
                <Link to="/login" style={{ textDecoration: 'none' }}>
                  <Button variant="outline" fullWidth>
                    Sign in
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
};
