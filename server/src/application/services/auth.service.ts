import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { AppError } from '../../shared/AppError.js';
import { authRepository } from '../../infrastructure/db/repositories/auth.repository.js';

export interface AccessTokenPayload {
  userId: string;
  companyId: string;
}

export interface RefreshTokenPayload {
  userId: string;
}

function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
}

function signRefreshToken(payload: RefreshTokenPayload): string {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, { expiresIn: '7d' });
}

export const authService = {
  async login(email: string, password: string) {
    const user = await authRepository.findUserByEmail(email);
    if (!user) {
      throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password', 401);
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError('INVALID_CREDENTIALS', 'Invalid email or password', 401);
    }

    const memberships = await authRepository.findMembershipsByUser(user.id);
    if (memberships.length === 0) {
      throw new AppError('NO_BRANCH_ACCESS', 'User has no branch memberships', 403);
    }

    const companyId = String(memberships[0].companyId);
    const accessToken = signAccessToken({ userId: user.id, companyId });
    const refreshToken = signRefreshToken({ userId: user.id });

    const refreshHash = await bcrypt.hash(refreshToken, 10);
    await authRepository.updateRefreshTokenHash(user.id, refreshHash);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        companyId,
        memberships,
      },
    };
  },

  async refresh(refreshToken: string) {
    if (!refreshToken) {
      throw new AppError('UNAUTHORIZED', 'Refresh token missing', 401);
    }

    let decoded: RefreshTokenPayload;
    try {
      decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as RefreshTokenPayload;
    } catch {
      throw new AppError('UNAUTHORIZED', 'Invalid refresh token', 401);
    }

    const user = await authRepository.findUserById(decoded.userId);
    if (!user || !user.isActive || !user.refreshTokenHash) {
      throw new AppError('UNAUTHORIZED', 'Session expired', 401);
    }

    const matches = await bcrypt.compare(refreshToken, user.refreshTokenHash);
    if (!matches) {
      throw new AppError('UNAUTHORIZED', 'Invalid refresh token', 401);
    }

    const memberships = await authRepository.findMembershipsByUser(user.id);
    if (memberships.length === 0) {
      throw new AppError('NO_BRANCH_ACCESS', 'User has no branch memberships', 403);
    }

    const companyId = String(memberships[0].companyId);
    const newAccessToken = signAccessToken({ userId: user.id, companyId });
    const newRefreshToken = signRefreshToken({ userId: user.id });

    const refreshHash = await bcrypt.hash(newRefreshToken, 10);
    await authRepository.updateRefreshTokenHash(user.id, refreshHash);

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    };
  },

  async logout(userId: string) {
    await authRepository.updateRefreshTokenHash(userId, null);
  },

  async me(userId: string) {
    const user = await authRepository.findUserById(userId);
    if (!user || !user.isActive) {
      throw new AppError('UNAUTHORIZED', 'User not found', 401);
    }
    const memberships = await authRepository.findMembershipsByUser(user.id);
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      memberships,
    };
  },
};
