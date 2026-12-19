import React from 'react';
import { Dices } from 'lucide-react';
import { generateDiscriminatorTag, sanitizeDiscriminatorTag } from '../utils/identity';

interface IdentityInputProps {
  username: string;
  tag: string;
  onUsernameChange: (value: string) => void;
  onTagChange: (value: string) => void;
  autoFocus?: boolean;
}

export const IdentityInput: React.FC<IdentityInputProps> = ({
  username,
  tag,
  onUsernameChange,
  onTagChange,
  autoFocus = false,
}) => {
  const handleGenerateCode = () => onTagChange(generateDiscriminatorTag());

  return (
    <div className="identity-fields">
      <div className="form-group">
        <div className="form-label-row">
          <label htmlFor="identity-username" className="form-label">
            Username
          </label>
          <span className="form-hint">{username.length}/15</span>
        </div>

        <div className="identity-input-shell">
          <input
            id="identity-username"
            type="text"
            className="identity-username-field"
            value={username}
            onChange={(e) => onUsernameChange(e.target.value.slice(0, 15))}
            placeholder="Choose a username"
            maxLength={15}
            minLength={1}
            required
            autoFocus={autoFocus}
            autoComplete="username"
            aria-label="Username"
          />
        </div>
      </div>

      <div className="identity-code-row">
        <div className="identity-code-description">
          <label htmlFor="identity-code" className="form-label">
            Code
          </label>
          <span className="identity-code-hint" id="identity-code-hint">
            4 letters or numbers; edit or generate another
          </span>
        </div>

        <div className="identity-code-editor">
          <span className="identity-code-hash" aria-hidden="true">#</span>
          <input
            id="identity-code"
            type="text"
            className="identity-code-field"
            value={tag}
            onChange={(e) => onTagChange(sanitizeDiscriminatorTag(e.target.value))}
            maxLength={4}
            minLength={4}
            pattern="[a-z0-9]{4}"
            required
            spellCheck={false}
            autoCapitalize="none"
            autoComplete="off"
            aria-label="Four-character profile code"
            aria-describedby="identity-code-hint"
          />
          <button
            type="button"
            className="identity-reroll-btn"
            onClick={handleGenerateCode}
            title="Generate a random code"
            aria-label="Generate a random code"
          >
            <Dices size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};
