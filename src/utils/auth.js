/** Firebase Auth rejects anything shorter. */
export const MIN_PASSWORD_LENGTH = 6;

/** @param {string} value */
export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(String(value || '').trim());
}

const MESSAGE_KEYS = {
  'auth/invalid-credential': 'auth.errors.credential',
  'auth/wrong-password': 'auth.errors.credential',
  'auth/user-not-found': 'auth.errors.credential',
  'auth/invalid-email': 'auth.emailInvalid',
  'auth/email-already-in-use': 'auth.errors.emailInUse',
  'auth/weak-password': 'auth.errors.weakPassword',
  'auth/too-many-requests': 'auth.errors.tooMany',
  'auth/network-request-failed': 'auth.errors.network',
};

/**
 * Readable text for the common Firebase Auth errors; the original message otherwise.
 *
 * @param {any} error
 * @param {(key: string) => string} t
 */
export function getAuthErrorMessage(error, t) {
  const key = MESSAGE_KEYS[error?.code];
  return key ? t(key) : error?.message || String(error);
}
