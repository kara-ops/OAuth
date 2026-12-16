import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface IdentityBadgeProps {
  username?: string | null;
  code?: string | null;
  size?: 'sm' | 'md' | 'lg';
  copyable?: boolean;
  placeholderUsername?: string;
}

export const IdentityBadge: React.FC<IdentityBadgeProps> = ({
  username,
  code,
  size = 'md',
  copyable = false,
  placeholderUsername = 'username',
}) => {
  const [copied, setCopied] = useState(false);

  const displayName = username && username.trim().length > 0 ? username : placeholderUsername;
  const isPlaceholder = !username || username.trim().length === 0;
  const displayCode = code && code.trim().length > 0 ? (code.startsWith('#') ? code : `#${code}`) : '#0000';

  const handleCopy = async () => {
    if (!copyable || isPlaceholder) return;
    try {
      await navigator.clipboard.writeText(`${displayName}${displayCode}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <span className={`identity-badge identity-badge--${size}`}>
      <span className={`identity-badge-user ${isPlaceholder ? 'is-placeholder' : ''}`}>
        {displayName}
      </span>
      <span className="identity-badge-divider" aria-hidden="true" />
      <span className="identity-badge-code">{displayCode}</span>
      {copyable && !isPlaceholder && (
        <button
          type="button"
          className="identity-badge-copy"
          onClick={handleCopy}
          title={copied ? 'Copied!' : `Copy ${displayName}${displayCode}`}
          aria-label={copied ? 'Copied handle' : 'Copy handle'}
        >
          {copied ? <Check size={14} color="#15803d" /> : <Copy size={14} />}
        </button>
      )}
    </span>
  );
};
