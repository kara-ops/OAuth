import React, { useState } from 'react';
import { Bell, Check, Copy } from 'lucide-react';

interface OtpNotificationProps {
  value: string;
}

export const OtpNotification: React.FC<OtpNotificationProps> = ({ value }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div className="top-notification-wrap" role="status" aria-live="polite">
      <div className="top-notification">
        <div className="top-notification-left">
          <span className="top-notification-icon" aria-hidden="true">
            <Bell size={15} />
          </span>
          <div className="top-notification-text">
            <p className="top-notification-title">Verification code received</p>
            <p className="top-notification-sub">
              Enter this code in the verification field below to complete sign up.
            </p>
          </div>
        </div>

        <div className="top-notification-actions">
          <code className="top-notification-code">{value}</code>
          <button
            type="button"
            className="cookie-copy-btn"
            onClick={handleCopy}
            title={copied ? 'Copied!' : 'Copy verification code'}
            aria-label={copied ? 'Copied verification code' : 'Copy verification code'}
          >
            {copied ? <Check size={14} color="#15803d" /> : <Copy size={14} />}
          </button>
        </div>
      </div>
    </div>
  );
};
