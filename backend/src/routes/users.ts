import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcrypt';
import oracledb from 'oracledb';
import { executeQuery, executeTransaction } from '../config/database';
import { authenticateToken, requireHeadAdmin, AuthRequest } from '../middleware/auth';
import { logAudit } from '../utils/audit';
import { AppError } from '../middleware/errorHandler';

const router = Router();
const HEAD_ROLE_NAMES = new Set(['HEAD_ADMIN', 'Administrator']);

// GET /api/users - Head Admin only
router.get('/', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const users = await executeQuery(
      `SELECT U.USER_ID, U.EMAIL, U.FULL_NAME, U.STATUS, U.BRANCH_ID,
              U.FAILED_LOGIN_COUNT, U.LAST_LOGIN_AT, U.CREATED_AT,
              B.BRANCH_NAME, B.BRANCH_CODE,
              LISTAGG(R.ROLE_NAME, ',') WITHIN GROUP (ORDER BY R.ROLE_ID) AS ROLES
       FROM APP_USER U
       LEFT JOIN BRANCH B ON U.BRANCH_ID = B.BRANCH_ID
       LEFT JOIN USER_ROLE UR ON U.USER_ID = UR.USER_ID
       LEFT JOIN ROLE R ON UR.ROLE_ID = R.ROLE_ID
       GROUP BY U.USER_ID, U.EMAIL, U.FULL_NAME, U.STATUS, U.BRANCH_ID,
                U.FAILED_LOGIN_COUNT, U.LAST_LOGIN_AT, U.CREATED_AT, B.BRANCH_NAME, B.BRANCH_CODE
       ORDER BY U.USER_ID`
    );
    res.json(users);
  } catch (error) { next(error); }
});

// GET /api/users/roles - Head Admin only
router.get('/roles', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const roles = await executeQuery(`SELECT ROLE_ID, ROLE_NAME, DESCRIPTION FROM ROLE ORDER BY ROLE_ID`);
    res.json(roles);
  } catch (error) { next(error); }
});

// GET /api/users/audit-logs - Head Admin only
router.get('/audit-logs', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const logs = await executeQuery(
      `SELECT * FROM (
         SELECT A.AUDIT_ID, A.USER_ID, U.EMAIL, U.FULL_NAME, A.ACTION_NAME, A.ENTITY_NAME,
                A.ENTITY_ID, A.DETAILS, A.IP_ADDRESS, A.CREATED_AT
         FROM AUDIT_LOG A
         LEFT JOIN APP_USER U ON A.USER_ID = U.USER_ID
         ORDER BY A.CREATED_AT DESC
       ) WHERE ROWNUM <= 100`
    );
    res.json(logs);
  } catch (error) { next(error); }
});

// POST /api/users - Create Head or Branch user (Head Admin only)
router.post('/', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const data = z.object({
      email: z.string().trim().email('Valid email is required'),
      fullName: z.string().trim().min(2).max(150),
      password: z.string().min(6, 'Password must be at least 6 characters'),
      roleName: z.string().trim().min(1),
      branchId: z.coerce.number().int().positive().optional().nullable(),
      status: z.enum(['ACTIVE', 'INACTIVE', 'LOCKED']).optional(),
    }).parse(req.body);

    const isHeadRole = HEAD_ROLE_NAMES.has(data.roleName);
    if (!isHeadRole && !data.branchId) {
      throw new AppError(400, `Role ${data.roleName} must be assigned to a specific pharmacy branch.`);
    }

    const assignedBranchId = isHeadRole ? null : data.branchId!;
    const hash = await bcrypt.hash(data.password, 10);

    const newUserId = await executeTransaction(async (conn) => {
      const roleRes = await conn.execute(
        `SELECT ROLE_ID FROM ROLE WHERE ROLE_NAME = :roleName`,
        { roleName: data.roleName },
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
      if (!roleRes.rows || roleRes.rows.length === 0) {
        throw new AppError(400, `Unknown role: ${data.roleName}`);
      }
      const roleId = (roleRes.rows[0] as any).ROLE_ID;

      const userIns = await conn.execute(
        `INSERT INTO APP_USER (EMAIL, FULL_NAME, PASSWORD_HASH, STATUS, FAILED_LOGIN_COUNT, CREATED_AT, BRANCH_ID)
         VALUES (:email, :fullName, :hash, :status, 0, SYSTIMESTAMP, :branchId)
         RETURNING USER_ID INTO :userId`,
        {
          email: data.email.toLowerCase(),
          fullName: data.fullName,
          hash,
          status: data.status || 'ACTIVE',
          branchId: assignedBranchId,
          userId: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT },
        },
        { autoCommit: false }
      );
      const userId = (userIns.outBinds as any).userId[0];

      await conn.execute(
        `INSERT INTO USER_ROLE (USER_ID, ROLE_ID, BRANCH_ID) VALUES (:userId, :roleId, :branchId)`,
        { userId, roleId, branchId: assignedBranchId },
        { autoCommit: false }
      );

      return userId;
    });

    await logAudit({
      userId: req.user?.userId,
      actionName: 'USER_CREATED',
      entityName: 'APP_USER',
      entityId: newUserId,
      details: `Created user ${data.email} (${data.roleName}, branch=${assignedBranchId ?? 'HEAD'})`,
      ipAddress: req.ip,
    });

    res.status(201).json({ message: 'User created successfully', userId: newUserId });
  } catch (error) { next(error); }
});

// PUT /api/users/:id - Update user role, branch, status, or password (Head Admin only)
router.put('/:id', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = z.object({
      fullName: z.string().trim().min(2).max(150).optional(),
      roleName: z.string().trim().optional(),
      branchId: z.coerce.number().int().positive().optional().nullable(),
      status: z.enum(['ACTIVE', 'INACTIVE', 'LOCKED']).optional(),
      password: z.string().min(6).optional(),
    }).parse(req.body);

    await executeTransaction(async (conn) => {
      const existing = await conn.execute(
        `SELECT USER_ID, FULL_NAME, BRANCH_ID, STATUS FROM APP_USER WHERE USER_ID = :id`,
        { id },
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
      if (!existing.rows || existing.rows.length === 0) {
        throw new AppError(404, 'User not found');
      }
      const prev = existing.rows[0] as any;
      const isHeadRole = data.roleName ? HEAD_ROLE_NAMES.has(data.roleName) : undefined;
      const nextBranchId =
        isHeadRole === true ? null : data.branchId !== undefined ? data.branchId : prev.BRANCH_ID;

      if (data.roleName && !HEAD_ROLE_NAMES.has(data.roleName) && !nextBranchId) {
        throw new AppError(400, `Role ${data.roleName} requires a branch assignment`);
      }

      const pwdSql = data.password ? `, PASSWORD_HASH = :passwordHash` : '';
      const binds: any = {
        id,
        fullName: data.fullName || prev.FULL_NAME,
        status: data.status || prev.STATUS,
        branchId: nextBranchId ?? null,
      };
      if (data.password) binds.passwordHash = await bcrypt.hash(data.password, 10);

      await conn.execute(
        `UPDATE APP_USER SET FULL_NAME = :fullName, STATUS = :status, BRANCH_ID = :branchId ${pwdSql} WHERE USER_ID = :id`,
        binds,
        { autoCommit: false }
      );

      if (data.roleName) {
        const roleRes = await conn.execute(
          `SELECT ROLE_ID FROM ROLE WHERE ROLE_NAME = :roleName`,
          { roleName: data.roleName },
          { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        if (!roleRes.rows || roleRes.rows.length === 0) {
          throw new AppError(400, `Unknown role: ${data.roleName}`);
        }
        const roleId = (roleRes.rows[0] as any).ROLE_ID;
        await conn.execute(`DELETE FROM USER_ROLE WHERE USER_ID = :id`, { id }, { autoCommit: false });
        await conn.execute(
          `INSERT INTO USER_ROLE (USER_ID, ROLE_ID, BRANCH_ID) VALUES (:id, :roleId, :branchId)`,
          { id, roleId, branchId: nextBranchId ?? null },
          { autoCommit: false }
        );
      }
    });

    await logAudit({
      userId: req.user?.userId,
      actionName: 'USER_UPDATED',
      entityName: 'APP_USER',
      entityId: id,
      details: `Updated user ${id}`,
      ipAddress: req.ip,
    });

    res.json({ message: 'User updated successfully' });
  } catch (error) { next(error); }
});

export default router;
