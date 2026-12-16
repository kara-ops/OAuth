import React from 'react';
import { Dices } from 'lucide-react';
import { IdentityBadge } from './IdentityBadge';
import { generateDiscriminatorTag, sanitizeDiscriminatorTag } from '../utils/identity';

interface IdentityInputProps {
  username: string;
  tag: string;
  onUsernameChange: (value: string) => void;
  onTagChange: (value: string) => void;
  error?: string;
  autoFocus?: boolean;
}

export const IdentityInput: React.FC<IdentityInputProps> = ({
  username,
  tag,
  onUsernameChange,
  onTagChange,
  error,
  autoFocus = false,
}) => {
  const handleReroll = () => {
    onTagChange(generateDiscriminatorTag());
  };

  return (
    <div className="form-group">
      <div className="form-label-row">
        <label htmlFor="identity-username" className="form-label">
          Username &amp; Code
        </label>
        <span className="form-hint">{username.length}/15</span>
      </div>

      <div className="identity-input-shell">
        <div className="identity-username-cell">
          <input
            id="identity-username"
            type="text"
            className="identity-username-field"
            value={username}
            onChange={(e) => onUsernameChange(e.target.value.slice(0, 15))}
            placeholder="Pick any username"
            maxLength={15}
            minLength={1}
            required
            autoFocus={autoFocus}
            autoComplete="username"
            aria-label="Username"
          />
        </div>

        <div className="identity-split-bar" aria-hidden="true" />

        <div className="identity-code-cell">
          <span className="identity-code-hash" aria-hidden="true">
            #
          </span>
          <input
            id="identity-code"
            type="text"
            className="identity-code-field"
            value={tag}
            onChange={(e) => onTagChange(sanitizeDiscriminatorTag(e.target.value))}
            placeholder="a1b2"
            maxLength={4}
            minLength={4}
            pattern="[a-z0-9]{4}"
            required
            spellCheck={false}
            autoCapitalize="none"
            autoComplete="off"
            aria-label="4-character discriminator code"
          />
          <button
            type="button"
            className="identity-reroll-btn"
            onClick={handleReroll}
            title="Generate random 5-character code"
            aria-label="Generate random code"
          >
            <Dices size={15} />
          </button>
        </div>
      </div>

      <div className="identity-preview-row">
        <span className="identity-preview-label">Your handle</span>
        <IdentityBadge
          username={username.trim() || undefined}
          code={`#${tag.padEnd(4, '·')}`}
          size="sm"
          placeholderUsername="username"
        />
      </div>

      {error && <p className="field-error">{error}</p>}
    </div>
  );
};
