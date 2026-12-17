import type { AuthUser } from '../lib/types';
import type { UserDocument } from '../models/user.model';

/** Public user shape – never includes passwordHash. */
export function toAuthUser(user: UserDocument): AuthUser {
  return { id: user.id as string, email: user.email, name: user.name };
}
