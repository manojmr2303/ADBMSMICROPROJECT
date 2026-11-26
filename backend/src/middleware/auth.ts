import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JwtPayload } from '../types';
import { executeQuery } from '../config/database';
import { logAudit } from '../utils/audit';
import { AppError } from './errorHandler';

export interface AuthRequest extends Request {
  user?: JwtPayload;
}

const HEAD_ROLES = new Set(['HEAD_ADMIN', 'Administrator']);

export async function authenticateToken(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    // Login is disabled: automatically authenticate as a head admin user
    try {
      const admins = await executeQuery<any>(
        `SELECT u.USER_ID, u.EMAIL, u.FULL_NAME, u.BRANCH_ID,
                b.BRANCH_NAME, b.BRANCH_CODE
         FROM APP_USER u
         LEFT JOIN BRANCH b ON u.BRANCH_ID = b.BRANCH_ID
         WHERE UPPER(u.STATUS) = 'ACTIVE'
           AND u.USER_ID IN (
             SELECT UR.USER_ID
             FROM USER_ROLE UR
             JOIN ROLE R ON UR.ROLE_ID = R.ROLE_ID
             WHERE R.ROLE_NAME IN ('HEAD_ADMIN', 'Administrator')
           )`,
        {}
      );

      if (admins.length > 0) {
        const admin = admins[0];
        req.user = {
          userId: admin.USER_ID,
          email: admin.EMAIL,
          username: admin.EMAIL,
          fullName: admin.FULL_NAME,
          roles: ['HEAD_ADMIN', 'Administrator'],
          branchId: admin.BRANCH_ID ?? null,
          branchName: admin.BRANCH_NAME || null,
          branchCode: admin.BRANCH_CODE || null,
          isHeadAdmin: true,
        };
        next();
        return;
      }
    } catch (error) {
      console.error('Auto-authentication lookup failed:', error);
    }

    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }

  try {
    const secret = process.env.JWT_SECRET || 'your-super-secret-jwt-key';
    const decoded = jwt.verify(token, secret) as any;
    const userId = Number(decoded.userId);

    // Always verify live user status, roles, and branch assignment in Oracle
    const users = await executeQuery<any>(
      `SELECT U.USER_ID, U.EMAIL, U.FULL_NAME, U.STATUS, U.BRANCH_ID,
              B.BRANCH_NAME, B.BRANCH_CODE
       FROM APP_USER U
       LEFT JOIN BRANCH B ON U.BRANCH_ID = B.BRANCH_ID
       WHERE U.USER_ID = :userId`,
      { userId }
    );

    if (users.length === 0 || String(users[0].STATUS).toUpperCase() !== 'ACTIVE') {
      res.status(401).json({ error: 'User account is inactive or no longer exists' });
      return;
    }

    const dbUser = users[0];
    const roleRows = await executeQuery<{ ROLE_NAME: string; BRANCH_ID: number | null }>(
      `SELECT R.ROLE_NAME, UR.BRANCH_ID
       FROM USER_ROLE UR
       JOIN ROLE R ON UR.ROLE_ID = R.ROLE_ID
       WHERE UR.USER_ID = :userId`,
      { userId }
    );

    const roles = roleRows.map(r => r.ROLE_NAME);
    const assignedBranchId =
      dbUser.BRANCH_ID != null
        ? Number(dbUser.BRANCH_ID)
        : roleRows.find(r => r.BRANCH_ID != null)?.BRANCH_ID ?? null;

    // Only treat as HEAD_ADMIN if user holds a head role AND is not locked to a branch
    const isHeadAdmin =
      assignedBranchId === null && roles.some(r => HEAD_ROLES.has(r));

    if (!isHeadAdmin && assignedBranchId === null) {
      res.status(403).json({ error: 'Branch assignment is required for this account' });
      return;
    }

    req.user = {
      userId: dbUser.USER_ID,
      email: dbUser.EMAIL,
      username: dbUser.EMAIL,
      fullName: dbUser.FULL_NAME,
      roles,
      branchId: assignedBranchId,
      branchName: dbUser.BRANCH_NAME || null,
      branchCode: dbUser.BRANCH_CODE || null,
      isHeadAdmin,
    };

    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}

export function requireHeadAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (!req.user.isHeadAdmin) {
    logAudit({
      userId: req.user.userId,
      actionName: 'UNAUTHORIZED_HEAD_ACCESS',
      entityName: 'ROUTE',
      details: `Branch user (${req.user.email}) attempted head-only endpoint ${req.method} ${req.originalUrl}`,
      ipAddress: req.ip,
    });
    res.status(403).json({ error: 'Access denied: Head Branch administrator privileges required' });
    return;
  }
  next();
}

export function authorizeRoles(...allowedRoles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    if (req.user.isHeadAdmin) {
      next();
      return;
    }

    const hasRole = allowedRoles.some(role => req.user!.roles.includes(role));
    if (!hasRole) {
      logAudit({
        userId: req.user.userId,
        actionName: 'FORBIDDEN_ROLE_ACCESS',
        entityName: 'ROUTE',
        details: `User ${req.user.email} missing roles [${allowedRoles.join(',')}] on ${req.method} ${req.originalUrl}`,
        ipAddress: req.ip,
      });
      res.status(403).json({ error: 'Insufficient role permissions for this operation' });
      return;
    }

    next();
  };
}

/**
 * Resolves the authorized branch ID for any query/mutation.
 * - Head Admin: returns requested branchId if supplied (number), or null (meaning all branches).
 * - Branch User: rejects with 403 if a different branchId was supplied; otherwise returns user's assigned branchId.
 */
export function resolveAuthorizedBranchId(
  req: AuthRequest,
  requestedBranchId?: string | number | null
): number | null {
  const user = req.user;
  if (!user) throw new AppError(401, 'Authentication required');

  const hasRequested =
    requestedBranchId !== undefined &&
    requestedBranchId !== null &&
    String(requestedBranchId).trim() !== '' &&
    String(requestedBranchId).trim().toLowerCase() !== 'all';

  const parsed = hasRequested ? Number(requestedBranchId) : null;
  if (hasRequested && (!Number.isInteger(parsed) || (parsed as number) <= 0)) {
    throw new AppError(400, 'Invalid branch ID');
  }

  if (user.isHeadAdmin) {
    return parsed;
  }

  if (user.branchId == null) {
    throw new AppError(403, 'User is not assigned to any pharmacy branch');
  }

  if (parsed !== null && parsed !== user.branchId) {
    logAudit({
      userId: user.userId,
      actionName: 'CROSS_BRANCH_ACCESS_BLOCKED',
      entityName: 'BRANCH',
      entityId: parsed,
      details: `Branch ${user.branchId} user (${user.email}) attempted to access branch ${parsed} on ${req.method} ${req.originalUrl}`,
      ipAddress: req.ip,
    });
    throw new AppError(403, 'Access denied: you cannot access or modify another branch\'s data');
  }

  return user.branchId;
}

/**
 * Verifies a specific resource's owning branch matches the authenticated user's branch.
 */
export function assertBranchOwnership(req: AuthRequest, ownerBranchId: number | null | undefined, entityLabel = 'record'): void {
  const user = req.user;
  if (!user) throw new AppError(401, 'Authentication required');
  if (user.isHeadAdmin) return;

  if (ownerBranchId == null || Number(ownerBranchId) !== Number(user.branchId)) {
    logAudit({
      userId: user.userId,
      actionName: 'CROSS_BRANCH_RESOURCE_BLOCKED',
      entityName: entityLabel,
      details: `Branch ${user.branchId} user (${user.email}) blocked from ${entityLabel} belonging to branch ${ownerBranchId}`,
      ipAddress: req.ip,
    });
    throw new AppError(403, `Access denied: this ${entityLabel} belongs to another branch`);
  }
}
