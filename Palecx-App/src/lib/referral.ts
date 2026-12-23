// Crockford base32: niente I, L, O, U (si confondono con 1, 0 e V).
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE = /^[0-9ABCDEFGHJKMNPQRSTVWXYZ]{8}$/;

export function makeReferralCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => ALPHABET[b & 31]).join('');
}

export function isReferralCode(s: string): boolean {
  return CODE.test(s);
}
