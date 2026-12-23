import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { OtpNotification } from './OtpNotification';
import { useAuth } from '../context/AuthContext';
import { getCookie, ONBOARDING_COOKIE_NAME } from '../utils/cookies';

export const Layout: React.FC = () => {
  const { user } = useAuth();
  const location = useLocation();
  const showOnboardingOtp = !user && location.pathname === '/onboarding-signup-auth';
  const otpCookieValue = showOnboardingOtp ? getCookie(ONBOARDING_COOKIE_NAME) : null;

  return (
    <div className="app-shell">
      <Navbar />
      <main className="main-shell">
        {otpCookieValue && <OtpNotification key={otpCookieValue} value={otpCookieValue} />}
        <Outlet />
      </main>
    </div>
  );
};
