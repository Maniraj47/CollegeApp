// Shared auth rules and messages for the mobile and web clients.

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 6;
export const UNIVERSITY_EMAIL_HINT = 'Use your university email (.edu or @saveetha.com).';

export const isValidEmail = (email: string) => EMAIL_PATTERN.test(email.trim());

export const isUniversityEmail = (email: string | null | undefined) => {
  const value = (email || '').trim().toLowerCase();
  return value.endsWith('.edu') || value.endsWith('@saveetha.com');
};

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/invalid-login-credentials': 'Incorrect email or password.',
  'auth/wrong-password': 'Incorrect email or password.',
  'auth/user-not-found': 'No account found with this email.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/user-disabled': 'This account has been disabled. Contact support.',
  'auth/email-already-in-use': 'An account already exists with this email. Please sign in.',
  'auth/weak-password': `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
  'auth/operation-not-allowed': 'This sign-in method is not enabled. Contact support.',
  'auth/popup-closed-by-user': 'Sign-in was cancelled.',
  'auth/popup-blocked': 'Your browser blocked the sign-in popup. Please allow popups and try again.',
  'auth/account-exists-with-different-credential':
    'This email is already linked to another sign-in method. Use that method to sign in.',
};

export const getAuthErrorMessage = (error: unknown, fallback = 'Something went wrong. Please try again.') => {
  const err = error as { code?: string; message?: string } | null;
  if (err?.code && AUTH_ERROR_MESSAGES[err.code]) {
    return AUTH_ERROR_MESSAGES[err.code];
  }
  return err?.message && !err.message.startsWith('Firebase:') ? err.message : fallback;
};
