import { isUniqueViolation, type Database } from '@gateflow/db';
import { AppError } from '@gateflow/shared';
import { hashPassword, verifyPassword } from './password.js';
import type { SessionUser } from './sessions.js';

interface Credentials {
  email: string;
  password: string;
}

export async function signup(database: Database, input: Credentials): Promise<SessionUser> {
  const passwordHash = await hashPassword(input.password);
  try {
    // Insert and let the unique index decide. "Check, then insert" would be a race.
    return await database.user.create({
      data: { email: input.email, passwordHash },
      select: { id: true, email: true },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
    }
    throw error;
  }
}

export async function login(database: Database, input: Credentials): Promise<SessionUser> {
  const user = await database.user.findUnique({ where: { email: input.email } });
  const valid = await verifyPassword(user?.passwordHash, input.password);
  if (!user || !valid) {
    // One message for both cases, so login cannot be used to discover accounts.
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
  }
  return { id: user.id, email: user.email };
}
