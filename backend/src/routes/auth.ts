import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { executeQuery, executeNonQuery } from '../config/database';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { logAudit } from '../utils/audit';

const router = Router();
const HEAD_ROLES = new Set(['HEAD_ADMIN', 'Administrator']);

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const email = (req.body.email || req.body.username || '').trim();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const users = await executeQuery<any>(
      `SELECT U.USER_ID, U.EMAIL, U.FULL_NAME, U.PASSWORD_HASH, U.STATUS, U.BRANCH_ID,
              B.BRANCH_NAME, B.BRANCH_CODE, B.CITY
       FROM APP_USER U
       LEFT JOIN BRANCH B ON U.BRANCH_ID = B.BRANCH_ID
       WHERE LOWER(U.EMAIL) = LOWER(:email)`,
      { email }
    );

    if (users.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = users[0];
    if (String(user.STATUS).toUpperCase() !== 'ACTIVE') {
      return res.status(403).json({ error: `Account is ${user.STATUS}. Contact Head Branch administrator.` });
    }

    const isPasswordValid = await bcrypt.compare(password, user.PASSWORD_HASH);
    if (!isPasswordValid) {
      await executeNonQuery(
        `UPDATE APP_USER SET FAILED_LOGIN_COUNT = FAILED_LOGIN_COUNT + 1 WHERE USER_ID = :userId`,
        { userId: user.USER_ID }
      );
      await logAudit({
        userId: user.USER_ID,
        actionName: 'LOGIN_FAILED',
        entityName: 'APP_USER',
        entityId: user.USER_ID,
        details: `Failed login attempt for ${email}`,
        ipAddress: req.ip,
      });
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const roleRows = await executeQuery<{ ROLE_NAME: string; BRANCH_ID: number | null }>(
      `SELECT R.ROLE_NAME, UR.BRANCH_ID
       FROM USER_ROLE UR
       JOIN ROLE R ON UR.ROLE_ID = R.ROLE_ID
       WHERE UR.USER_ID = :userId`,
      { userId: user.USER_ID }
    );

    const roleNames = roleRows.map(r => r.ROLE_NAME);
    const assignedBranchId =
      user.BRANCH_ID != null
        ? Number(user.BRANCH_ID)
        : roleRows.find(r => r.BRANCH_ID != null)?.BRANCH_ID ?? null;
    const isHeadAdmin = assignedBranchId === null && roleNames.some(r => HEAD_ROLES.has(r));

    if (!isHeadAdmin && assignedBranchId === null) {
      return res.status(403).json({ error: 'Account has no assigned branch. Contact Head Branch admin.' });
    }

    let branchName = user.BRANCH_NAME || null;
    let branchCode = user.BRANCH_CODE || null;
    if (!branchName && assignedBranchId != null) {
      const br = await executeQuery<any>(
        `SELECT BRANCH_NAME, BRANCH_CODE FROM BRANCH WHERE BRANCH_ID = :id`,
        { id: assignedBranchId }
      );
      branchName = br[0]?.BRANCH_NAME || null;
      branchCode = br[0]?.BRANCH_CODE || null;
    }

    const token = jwt.sign(
      {
        userId: user.USER_ID,
        email: user.EMAIL,
        fullName: user.FULL_NAME,
        roles: roleNames,
        branchId: assignedBranchId,
        isHeadAdmin,
      },
      process.env.JWT_SECRET || 'your-super-secret-jwt-key',
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' } as any
    );

    await executeNonQuery(
      `UPDATE APP_USER SET LAST_LOGIN_AT = SYSTIMESTAMP, FAILED_LOGIN_COUNT = 0 WHERE USER_ID = :userId`,
      { userId: user.USER_ID }
    );

    await logAudit({
      userId: user.USER_ID,
      actionName: 'LOGIN_SUCCESS',
      entityName: 'APP_USER',
      entityId: user.USER_ID,
      details: `${isHeadAdmin ? 'HEAD_ADMIN' : `BRANCH_${assignedBranchId}`} logged in`,
      ipAddress: req.ip,
    });

    res.json({
      token,
      user: {
        id: user.USER_ID,
        email: user.EMAIL,
        fullName: user.FULL_NAME,
        roles: roleNames,
        branchId: assignedBranchId,
        branchName,
        branchCode,
        isHeadAdmin,
      },
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/auth/logout
router.post('/logout', authenticateToken, async (req: AuthRequest, res) => {
  await logAudit({
    userId: req.user?.userId,
    actionName: 'LOGOUT',
    entityName: 'APP_USER',
    entityId: req.user?.userId,
    ipAddress: req.ip,
  });
  res.json({ message: 'Logged out successfully' });
});

// GET /api/auth/me
router.get('/me', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const userId = req.user!.userId;
    const users = await executeQuery<any>(
      `SELECT U.USER_ID, U.EMAIL, U.FULL_NAME, U.STATUS, U.BRANCH_ID, U.CREATED_AT, U.LAST_LOGIN_AT,
              B.BRANCH_NAME, B.BRANCH_CODE, B.CITY
       FROM APP_USER U
       LEFT JOIN BRANCH B ON U.BRANCH_ID = B.BRANCH_ID
       WHERE U.USER_ID = :userId`,
      { userId }
    );

    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = users[0];
    res.json({
      id: user.USER_ID,
      email: user.EMAIL,
      fullName: user.FULL_NAME,
      roles: req.user!.roles,
      branchId: req.user!.branchId,
      branchName: req.user!.branchName,
      branchCode: req.user!.branchCode,
      isHeadAdmin: req.user!.isHeadAdmin,
      status: user.STATUS,
      createdAt: user.CREATED_AT,
      lastLogin: user.LAST_LOGIN_AT,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
