import { hash, verify } from '@node-rs/argon2';

/**
 * Argon2id (FR-AUTH-001). @node-rs/argon2 defaults are the OWASP recommendation:
 * m=19456 KiB, t=2, p=1.
 */
export function hashPassword(password: string) {
  return hash(password);
}

export async function verifyPassword(passwordHash: string, password: string) {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false; // malformed hash
  }
}

// Hash of a random string, used to spend the same time when the account doesn't exist,
// so response timing doesn't reveal which emails are registered.
let dummy: Promise<string> | undefined;
export async function burnVerifyTime(password: string) {
  dummy ??= hash(`no-such-user-${Math.random()}`);
  await verifyPassword(await dummy, password);
}
