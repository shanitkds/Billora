import { ERROR_CODES } from '../constants/errorCodes';
import type { AuthUser } from '../lib/types';
import type { LoginInput } from '../validators/auth.validator';
import { ApiError, httpErrors } from '../utils/ApiError';
import { UserModel } from '../models/user.model';
import { verifyPassword } from '../utils/hash';
import { toAuthUser } from '../utils/userSerializer';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens';
import type { SessionTokens } from '../utils/authCookies';
import { env } from '../config';

export async function login({ email, password }: LoginInput): Promise<AuthUser> {
  const user = await UserModel.findOne({ email }).select('+passwordHash');
  const passwordMatches = await verifyPassword(password, user?.passwordHash);

  if (!user || !passwordMatches) {
    throw new ApiError(401, ERROR_CODES.INVALID_CREDENTIALS, 'Incorrect email or password');
  }

  return toAuthUser(user);
}

export async function getUserById(id: string): Promise<AuthUser> {
  const user = await UserModel.findById(id);
  if (!user) throw httpErrors.unauthorized('Account no longer exists');
  return toAuthUser(user);
}

/** A new access + refresh token pair for the user (login and refresh). */
export function issueTokens(user: AuthUser): SessionTokens {
  return {
    accessToken: signAccessToken(user, env.JWT_SECRET, env.JWT_ACCESS_EXPIRES_IN),
    refreshToken: signRefreshToken(user.id, env.JWT_REFRESH_SECRET, env.JWT_REFRESH_EXPIRES_IN),
  };
}

/**
 * Checks a refresh token and returns the user with a NEW token pair (rotation).
 * The user is re-loaded, so a deleted account can't refresh and a changed
 * name/email reaches the new access token.
 */
export async function refresh(
  refreshToken: string | undefined,
): Promise<{ user: AuthUser; tokens: SessionTokens }> {
  const userId = refreshToken ? verifyRefreshToken(refreshToken, env.JWT_REFRESH_SECRET) : null;
  if (!userId) throw httpErrors.unauthorized('Your session has expired. Please sign in again.');

  const user = await getUserById(userId);
  return { user, tokens: issueTokens(user) };
}
