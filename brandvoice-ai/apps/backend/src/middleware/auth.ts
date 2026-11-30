import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AuthenticationError, AuthorizationError } from './errorHandler';
import { prisma } from '../lib/prisma';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  organizationId?: string;
  role?: string; // ADMIN | EDITOR | WRITER | VIEWER
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

export async function authenticate(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7)
      : (req.cookies?.['token'] as string | undefined);

    if (!token) {
      throw new AuthenticationError('Authentication required');
    }

    const secret = process.env.JWT_SECRET || 'brandvoice-dev-jwt-secret';
    const decoded = jwt.verify(token, secret) as { id: string; email: string; organizationId?: string };

    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
      include: { memberships: true },
    });

    if (!user) {
      throw new AuthenticationError('User not found');
    }

    const headerOrgId = req.headers['x-organization-id'] as string | undefined;
    const requestedOrgId = headerOrgId || decoded.organizationId;

    let activeMembership = user.memberships.find((m) => m.organizationId === requestedOrgId);
    if (!activeMembership) {
      activeMembership = user.memberships[0];
    }

    let normalizedRole = (activeMembership?.role || 'VIEWER').toUpperCase();
    if (normalizedRole === 'OWNER') normalizedRole = 'ADMIN';

    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      organizationId: activeMembership?.organizationId,
      role: normalizedRole,
    };

    next();
  } catch (error) {
    if (error instanceof AuthenticationError || error instanceof AuthorizationError) {
      next(error);
      return;
    }
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      next(new AuthenticationError('Invalid or expired token'));
      return;
    }
    next(error);
  }
}

export function requireRole(allowedRoles: string[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AuthenticationError('Authentication required'));
    }
    const userRole = (req.user.role || 'VIEWER').toUpperCase();
    if (userRole === 'OWNER' || userRole === 'ADMIN') {
      return next(); // Admins have full access
    }
    const normalizedAllowed = allowedRoles.map((r) => r.toUpperCase());
    if (!normalizedAllowed.includes(userRole)) {
      return next(new AuthorizationError(`Access denied: Requires ${allowedRoles.join(' or ')} permission`));
    }
    next();
  };
}

export const requireAdmin = requireRole(['ADMIN']);
export const requireEditor = requireRole(['ADMIN', 'EDITOR']);
export const requireWriter = requireRole(['ADMIN', 'EDITOR', 'WRITER']);

export function optionalAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  authenticate(req, res, () => next()).catch(() => next());
}

