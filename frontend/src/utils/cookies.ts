export const ONBOARDING_COOKIE_NAME = 'onboarding_otp';

/**
 * Reads a non-HttpOnly cookie value by name from document.cookie.
 */
export function getCookie(name: string): string | null {
  if (typeof document === 'undefined' || !document.cookie) {
    return null;
  }

  const prefix = `${name}=`;
  const cookies = document.cookie.split(';');

  for (const rawCookie of cookies) {
    const cookie = rawCookie.trim();
    if (!cookie.startsWith(prefix)) {
      continue;
    }

    let value = cookie.slice(prefix.length);
    if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) {
      value = value.slice(1, -1);
    }

    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }

  return null;
}

export function sanitizeOtpCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function isValidOtpCode(code: string): boolean {
  return /^[A-Z0-9]{6}$/.test(code);
}

/**
 * Deletes a non-HttpOnly cookie by expiring it immediately.
 */
export function deleteCookie(name: string): void {
  if (typeof document === 'undefined') {
    return;
  }
  document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
}
