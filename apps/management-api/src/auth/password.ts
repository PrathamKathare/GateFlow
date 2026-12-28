import argon2 from 'argon2';

// OWASP's baseline for Argon2id: 19 MiB of memory, 2 passes, 1 lane.
const OPTIONS = { type: argon2.argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (password: string): Promise<string> => argon2.hash(password, OPTIONS);

let decoy: Promise<string> | undefined;

/**
 * Verifies against a decoy hash when there is no user, so an unknown email takes
 * about as long as a wrong password and timing does not reveal who has an account.
 */
export async function verifyPassword(hash: string | undefined, password: string): Promise<boolean> {
  decoy ??= hashPassword('decoy password that matches nobody');
  const matches = await argon2.verify(hash ?? (await decoy), password);
  return hash !== undefined && matches;
}
