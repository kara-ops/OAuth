const CODE_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

/**
 * Generates a 4-character lowercase alphanumeric discriminator suffix (without '#').
 */
export function generateDiscriminatorTag(): string {
  let result = '';
  for (let i = 0; i < 4; i += 1) {
    result += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
  }
  return result;
}

/**
 * Sanitizes user input for the 4-character discriminator suffix (after '#').
 */
export function sanitizeDiscriminatorTag(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 4);
}

/**
 * Formats a 4-character suffix into the backend-required 5-character '#xxxx' code.
 */
export function formatDiscriminatorCode(tagOrCode: string): string {
  const clean = tagOrCode.startsWith('#') ? tagOrCode.slice(1) : tagOrCode;
  return `#${clean.toLowerCase().slice(0, 4)}`;
}

export function isValidDiscriminatorCode(code: string): boolean {
  return /^#[a-z0-9]{4}$/.test(code);
}

/**
 * Formats a FastAPI `detail` payload (string or validation error list) into a single message.
 */
export function formatFastApiDetail(detail: unknown, fallback: string): string {
  if (typeof detail === 'string' && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const messages = detail
      .map((item) => {
        if (typeof item === 'object' && item !== null && 'msg' in item) {
          return String((item as { msg: unknown }).msg);
        }
        return null;
      })
      .filter((m): m is string => Boolean(m));
    if (messages.length > 0) {
      return messages.join(' · ');
    }
  }
  return fallback;
}

/**
 * Extracts a human-readable error message from FastAPI/Axios responses.
 */
export function extractErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { data?: { detail?: unknown } } }).response;
    return formatFastApiDetail(response?.data?.detail, fallback);
  }
  return fallback;
}
