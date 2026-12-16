import { type InputHTMLAttributes, forwardRef, useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  rightSlot?: React.ReactNode;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, hint, rightSlot, error, className = '', id, type, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const isPassword = type === 'password';
    const [showPassword, setShowPassword] = useState(false);

    const resolvedType = isPassword && showPassword ? 'text' : type;

    return (
      <div className={`form-group ${className}`.trim()}>
        {(label || hint || rightSlot) && (
          <div className="form-label-row">
            {label ? (
              <label htmlFor={inputId} className="form-label">
                {label}
              </label>
            ) : (
              <span />
            )}
            {rightSlot ?? (hint ? <span className="form-hint">{hint}</span> : null)}
          </div>
        )}
        <div className="input-wrap">
          <input
            id={inputId}
            ref={ref}
            type={resolvedType}
            className={`form-input ${isPassword ? 'has-trailing' : ''} ${error ? 'is-error' : ''}`.trim()}
            {...props}
          />
          {isPassword && (
            <button
              type="button"
              className="input-trailing-btn"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              tabIndex={-1}
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          )}
        </div>
        {error && <p className="field-error">{error}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
