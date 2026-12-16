import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { Card } from '../components/Card';
import { Button } from '../components/Button';

export const ResetPasswordPage: React.FC = () => {
  return (
    <div className="auth-stage">
      <Card>
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              margin: '0 auto 1rem',
              borderRadius: 'var(--radius-full)',
              backgroundColor: 'var(--warning-bg)',
              border: '1px solid var(--warning-border)',
              color: 'var(--warning-text)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AlertTriangle size={20} />
          </div>
          <h1 className="auth-title">Reset unavailable</h1>
          <p className="auth-subtitle" style={{ marginBottom: '1.5rem' }}>
            Password reset links are temporarily offline. Please try again later.
          </p>
          <Link to="/login" style={{ textDecoration: 'none' }}>
            <Button variant="outline" fullWidth>
              <ArrowLeft size={15} />
              <span>Back to sign in</span>
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
};
