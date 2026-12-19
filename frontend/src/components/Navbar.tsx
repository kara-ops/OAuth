import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from './Button';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="nav-bar">
      <Link to={user ? '/dashboard' : '/login'} className="nav-brand">
        <span className="nav-logo-mark" aria-hidden="true">
          <ShieldCheck size={16} />
        </span>
        <span>Auth</span>
      </Link>

      <nav className="nav-actions" aria-label="Primary">
        {user ? (
          <>
            <Link to="/dashboard" style={{ textDecoration: 'none' }}>
              <span className="nav-profile-name">{user.username}</span>
            </Link>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut size={15} />
              <span>Sign out</span>
            </Button>
          </>
        ) : (
          <>
            {location.pathname !== '/login' && (
              <Link to="/login" style={{ textDecoration: 'none' }}>
                <Button variant="ghost" size="sm">
                  Sign in
                </Button>
              </Link>
            )}
            {location.pathname !== '/signup' && (
              <Link to="/signup" style={{ textDecoration: 'none' }}>
                <Button variant="outline" size="sm">
                  Create account
                </Button>
              </Link>
            )}
          </>
        )}
      </nav>
    </header>
  );
};
