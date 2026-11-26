import { Router } from 'express';
import { z } from 'zod';
import oracledb from 'oracledb';
import { executeQuery, executeNonQuery } from '../config/database';
import {
  authenticateToken,
  requireHeadAdmin,
  assertBranchOwnership,
  resolveAuthorizedBranchId,
  AuthRequest,
} from '../middleware/auth';
import { logAudit } from '../utils/audit';

const router = Router();

const branchSchema = z.object({
  branchCode: z.string().trim().min(1, 'Branch code is required').max(20),
  branchName: z.string().trim().min(1, 'Branch name is required').max(100),
  city: z.string().trim().min(1, 'City is required').max(50),
  state: z.string().trim().min(1, 'State is required').max(50),
  phone: z.string().trim().max(20).optional().nullable(),
  email: z.string().trim().max(100).optional().nullable(),
  address: z.string().trim().max(200).optional().nullable(),
  status: z.string().trim().optional(),
});

// GET /api/branches/directory - minimal public branch names/cities for inter-branch transfers
router.get('/directory', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const branches = await executeQuery(
      `SELECT BRANCH_ID, BRANCH_CODE, BRANCH_NAME, CITY, STATE, STATUS
       FROM BRANCH
       WHERE UPPER(STATUS) = 'ACTIVE'
       ORDER BY BRANCH_ID`
    );
    res.json(branches);
  } catch (error) {
    next(error);
  }
});

// GET /api/branches - Head Admin gets all; Branch users get only their own branch
router.get('/', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const authBranchId = resolveAuthorizedBranchId(req, req.query.branchId as string | undefined);
    let sql = `SELECT B.BRANCH_ID, B.BRANCH_CODE, B.BRANCH_NAME, B.CITY, B.STATE,
                      B.PHONE, B.EMAIL, B.ADDRESS, B.STATUS, B.CREATED_AT,
                      NVL(DS.ENABLED, 'Y') AS SITE_ENABLED,
                      DS.SITE_KEY
               FROM BRANCH B
               LEFT JOIN DATABASE_SITE DS ON DS.BRANCH_ID = B.BRANCH_ID`;
    const binds: any = {};
    if (authBranchId !== null) {
      sql += ` WHERE B.BRANCH_ID = :branchId`;
      binds.branchId = authBranchId;
    }
    sql += ` ORDER BY B.BRANCH_ID`;

    const branches = await executeQuery(sql, binds);
    res.json(branches);
  } catch (error) {
    next(error);
  }
});

// GET /api/branches/:id
router.get('/:id', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    assertBranchOwnership(req, id, 'branch');

    const branches = await executeQuery(
      `SELECT * FROM BRANCH WHERE BRANCH_ID = :id`,
      { id }
    );
    if (branches.length === 0) {
      return res.status(404).json({ error: 'Branch not found' });
    }
    res.json(branches[0]);
  } catch (error) {
    next(error);
  }
});

// POST /api/branches - Head Admin only
router.post('/', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const data = branchSchema.parse(req.body);
    const result = await executeNonQuery(
      `INSERT INTO BRANCH (BRANCH_CODE, BRANCH_NAME, CITY, STATE, PHONE, EMAIL, ADDRESS, STATUS)
       VALUES (:branchCode, :branchName, :city, :state, :phone, :email, :address, :status)
       RETURNING BRANCH_ID INTO :branchId`,
      {
        branchCode: data.branchCode.toUpperCase(),
        branchName: data.branchName,
        city: data.city,
        state: data.state,
        phone: data.phone || null,
        email: data.email || null,
        address: data.address || null,
        status: (data.status || 'ACTIVE').toUpperCase(),
        branchId: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT },
      }
    );

    const branchId = (result.outBinds as any)?.branchId?.[0];
    await logAudit({
      userId: req.user?.userId,
      actionName: 'BRANCH_CREATED',
      entityName: 'BRANCH',
      entityId: branchId,
      details: `Created branch ${data.branchCode}`,
      ipAddress: req.ip,
    });
    res.status(201).json({ message: 'Branch created successfully', branchId });
  } catch (error) {
    next(error);
  }
});

// PUT /api/branches/:id - Head Admin only
router.put('/:id', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = branchSchema.parse(req.body);

    const result = await executeNonQuery(
      `UPDATE BRANCH
       SET BRANCH_CODE = :branchCode,
           BRANCH_NAME = :branchName,
           CITY = :city,
           STATE = :state,
           PHONE = :phone,
           EMAIL = :email,
           ADDRESS = :address,
           STATUS = :status
       WHERE BRANCH_ID = :id`,
      {
        id,
        branchCode: data.branchCode.toUpperCase(),
        branchName: data.branchName,
        city: data.city,
        state: data.state,
        phone: data.phone || null,
        email: data.email || null,
        address: data.address || null,
        status: (data.status || 'ACTIVE').toUpperCase(),
      }
    );

    if (result.rowsAffected === 0) {
      return res.status(404).json({ error: 'Branch not found' });
    }

    res.json({ message: 'Branch updated successfully' });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/branches/:id - Head Admin only
router.delete('/:id', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    const result = await executeNonQuery(
      `DELETE FROM BRANCH WHERE BRANCH_ID = :id`,
      { id }
    );
    if (result.rowsAffected === 0) {
      return res.status(404).json({ error: 'Branch not found' });
    }
    res.json({ message: 'Branch deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export default router;
