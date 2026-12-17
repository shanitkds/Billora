import bcrypt from 'bcryptjs';

const BCRYPT_ROUNDS = 12;

/**
 * Compared against when the email does not exist, so a wrong email and a
 * wrong password take the same time (prevents user enumeration by timing).
 */
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', BCRYPT_ROUNDS);

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/** Checks a password; a missing user still costs one bcrypt compare (same timing). */
export function verifyPassword(password: string, hash: string | undefined): Promise<boolean> {
  return bcrypt.compare(password, hash ?? DUMMY_HASH);
}
