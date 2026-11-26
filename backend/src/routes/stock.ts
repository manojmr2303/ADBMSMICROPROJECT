import { Router } from 'express';
import { z } from 'zod';
import oracledb from 'oracledb';
import { executeQuery, executeTransaction } from '../config/database';
import {
  authenticateToken,
  authorizeRoles,
  resolveAuthorizedBranchId,
  assertBranchOwnership,
  AuthRequest,
} from '../middleware/auth';

const router = Router();

const stockSchema = z.object({
  branchId: z.coerce.number().int().positive().optional(),
  medicineId: z.coerce.number().int().positive(),
  availableQuantity: z.coerce.number().int().min(0),
  reservedQuantity: z.coerce.number().int().min(0).optional(),
  reorderLevel: z.coerce.number().int().min(0).optional(),
  batchNumber: z.string().trim().min(1, 'Batch number is required').max(50),
  batchExpiryDate: z.string().trim().optional().nullable(),
});

function computeStatus(avail: number, reorder: number): string {
  if (avail <= 0) return 'out-of-stock';
  if (avail <= reorder) return 'low-stock';
  return 'in-stock';
}

router.get('/', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const authBranchId = resolveAuthorizedBranchId(req, req.query.branchId as string | undefined);
    let sql = `SELECT BS.STOCK_ID, BS.BRANCH_ID, BS.MEDICINE_ID, BS.AVAILABLE_QUANTITY,
                      BS.RESERVED_QUANTITY, BS.REORDER_LEVEL, BS.BATCH_NUMBER,
                      BS.BATCH_EXPIRY_DATE, BS.LAST_STOCK_UPDATE, BS.STOCK_STATUS,
                      M.MEDICINE_NAME, M.GENERIC_NAME, M.SKU, M.UNIT_PRICE, B.BRANCH_NAME, B.BRANCH_CODE
               FROM BRANCH_STOCK BS
               JOIN MEDICINE M ON BS.MEDICINE_ID = M.MEDICINE_ID
               JOIN BRANCH B ON BS.BRANCH_ID = B.BRANCH_ID`;
    const binds: any = {};
    if (authBranchId !== null) {
      sql += ` WHERE BS.BRANCH_ID = :branchId`;
      binds.branchId = authBranchId;
    }
    sql += ` ORDER BY BS.BRANCH_ID, M.MEDICINE_NAME`;

    const stock = await executeQuery(sql, binds);
    res.json(stock);
  } catch (error) { next(error); }
});

router.get('/branch/:branchId', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const branchId = resolveAuthorizedBranchId(req, req.params.branchId);
    const stock = await executeQuery(
      `SELECT BS.*, M.MEDICINE_NAME, M.SKU, M.UNIT_PRICE, B.BRANCH_NAME
       FROM BRANCH_STOCK BS
       JOIN MEDICINE M ON BS.MEDICINE_ID = M.MEDICINE_ID
       JOIN BRANCH B ON BS.BRANCH_ID = B.BRANCH_ID
       WHERE BS.BRANCH_ID = :branchId
       ORDER BY M.MEDICINE_NAME`,
      { branchId }
    );
    res.json(stock);
  } catch (error) { next(error); }
});

router.get('/low-stock', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const authBranchId = resolveAuthorizedBranchId(req, req.query.branchId as string | undefined);
    let sql = `SELECT BS.*, M.MEDICINE_NAME, M.SKU, B.BRANCH_NAME
               FROM BRANCH_STOCK BS
               JOIN MEDICINE M ON BS.MEDICINE_ID = M.MEDICINE_ID
               JOIN BRANCH B ON BS.BRANCH_ID = B.BRANCH_ID
               WHERE BS.AVAILABLE_QUANTITY <= BS.REORDER_LEVEL`;
    const binds: any = {};
    if (authBranchId !== null) {
      sql += ` AND BS.BRANCH_ID = :branchId`;
      binds.branchId = authBranchId;
    }
    sql += ` ORDER BY BS.AVAILABLE_QUANTITY ASC`;

    const stock = await executeQuery(sql, binds);
    res.json(stock);
  } catch (error) { next(error); }
});

router.get('/movements', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const authBranchId = resolveAuthorizedBranchId(req, req.query.branchId as string | undefined);
    let inner = `SELECT SM.MOVEMENT_ID, SM.BRANCH_ID, SM.MEDICINE_ID, SM.MOVEMENT_TYPE, SM.QUANTITY,
                        SM.REFERENCE_TYPE, SM.REFERENCE_ID, SM.BATCH_NUMBER, SM.MOVEMENT_DATE, SM.NOTES,
                        M.MEDICINE_NAME, M.SKU, B.BRANCH_NAME
                 FROM STOCK_MOVEMENT SM
                 JOIN MEDICINE M ON SM.MEDICINE_ID = M.MEDICINE_ID
                 JOIN BRANCH B ON SM.BRANCH_ID = B.BRANCH_ID`;
    const binds: any = {};
    if (authBranchId !== null) {
      inner += ` WHERE SM.BRANCH_ID = :branchId`;
      binds.branchId = authBranchId;
    }
    inner += ` ORDER BY SM.MOVEMENT_DATE DESC, SM.MOVEMENT_ID DESC`;

    const movements = await executeQuery(`SELECT * FROM (${inner}) WHERE ROWNUM <= 50`, binds);
    res.json(movements);
  } catch (error) { next(error); }
});

router.post(
  '/',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Inventory Staff', 'Pharmacist'),
  async (req: AuthRequest, res, next) => {
    try {
      const data = stockSchema.parse(req.body);
      const authBranchId = resolveAuthorizedBranchId(req, data.branchId ?? null);
      if (!authBranchId) {
        return res.status(400).json({ error: 'Branch ID is required' });
      }

      const reorder = data.reorderLevel ?? 10;
      const reserved = data.reservedQuantity ?? 0;
      const status = computeStatus(data.availableQuantity, reorder);

      const stockId = await executeTransaction(async (conn) => {
        const expirySql = data.batchExpiryDate ? `TO_DATE(:batchExpiryDate, 'YYYY-MM-DD')` : `NULL`;
        const binds: any = {
          branchId: authBranchId,
          medicineId: data.medicineId,
          availableQuantity: data.availableQuantity,
          reservedQuantity: reserved,
          reorderLevel: reorder,
          batchNumber: data.batchNumber,
          stockStatus: status,
          stockId: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT },
        };
        if (data.batchExpiryDate) binds.batchExpiryDate = data.batchExpiryDate.slice(0, 10);

        const ins = await conn.execute(
          `INSERT INTO BRANCH_STOCK (BRANCH_ID, MEDICINE_ID, AVAILABLE_QUANTITY, RESERVED_QUANTITY, REORDER_LEVEL, BATCH_NUMBER, BATCH_EXPIRY_DATE, LAST_STOCK_UPDATE, STOCK_STATUS)
           VALUES (:branchId, :medicineId, :availableQuantity, :reservedQuantity, :reorderLevel, :batchNumber, ${expirySql}, SYSDATE, :stockStatus)
           RETURNING STOCK_ID INTO :stockId`,
          binds,
          { autoCommit: false }
        );
        const newId = (ins.outBinds as any)?.stockId?.[0];

        await conn.execute(
          `INSERT INTO STOCK_MOVEMENT (BRANCH_ID, MEDICINE_ID, MOVEMENT_TYPE, QUANTITY, REFERENCE_TYPE, REFERENCE_ID, BATCH_NUMBER, MOVEMENT_DATE, NOTES)
           VALUES (:branchId, :medicineId, 'in', :quantity, 'adjustment', :refId, :batchNumber, SYSDATE, 'Initial stock entry')`,
          {
            branchId: authBranchId,
            medicineId: data.medicineId,
            quantity: data.availableQuantity,
            refId: newId,
            batchNumber: data.batchNumber,
          },
          { autoCommit: false }
        );
        return newId;
      });

      res.status(201).json({ message: 'Stock added successfully', stockId });
    } catch (error) { next(error); }
  }
);

router.put(
  '/:id',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Inventory Staff', 'Pharmacist'),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      const body = z.object({
        availableQuantity: z.coerce.number().int().min(0),
        reservedQuantity: z.coerce.number().int().min(0).optional(),
        reorderLevel: z.coerce.number().int().min(0).optional(),
        batchNumber: z.string().trim().min(1).max(50).optional(),
        batchExpiryDate: z.string().trim().optional().nullable(),
      }).parse(req.body);

      await executeTransaction(async (conn) => {
        const existing = await conn.execute(
          `SELECT BRANCH_ID, MEDICINE_ID, AVAILABLE_QUANTITY, REORDER_LEVEL, BATCH_NUMBER FROM BRANCH_STOCK WHERE STOCK_ID = :id`,
          { id },
          { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        if (!existing.rows || existing.rows.length === 0) {
          throw new Error('Stock record not found');
        }
        const prev = existing.rows[0] as any;
        assertBranchOwnership(req, prev.BRANCH_ID, 'stock record');

        const reorder = body.reorderLevel ?? prev.REORDER_LEVEL ?? 10;
        const status = computeStatus(body.availableQuantity, reorder);
        const expirySql = body.batchExpiryDate ? `TO_DATE(:batchExpiryDate, 'YYYY-MM-DD')` : `BATCH_EXPIRY_DATE`;

        const binds: any = {
          id,
          availableQuantity: body.availableQuantity,
          reservedQuantity: body.reservedQuantity ?? 0,
          reorderLevel: reorder,
          batchNumber: body.batchNumber || prev.BATCH_NUMBER,
          stockStatus: status,
        };
        if (body.batchExpiryDate) binds.batchExpiryDate = body.batchExpiryDate.slice(0, 10);

        await conn.execute(
          `UPDATE BRANCH_STOCK
           SET AVAILABLE_QUANTITY = :availableQuantity,
               RESERVED_QUANTITY = :reservedQuantity,
               REORDER_LEVEL = :reorderLevel,
               BATCH_NUMBER = :batchNumber,
               BATCH_EXPIRY_DATE = ${expirySql},
               STOCK_STATUS = :stockStatus,
               LAST_STOCK_UPDATE = SYSDATE
           WHERE STOCK_ID = :id`,
          binds,
          { autoCommit: false }
        );

        const diff = body.availableQuantity - (prev.AVAILABLE_QUANTITY || 0);
        if (diff !== 0) {
          await conn.execute(
            `INSERT INTO STOCK_MOVEMENT (BRANCH_ID, MEDICINE_ID, MOVEMENT_TYPE, QUANTITY, REFERENCE_TYPE, REFERENCE_ID, BATCH_NUMBER, MOVEMENT_DATE, NOTES)
             VALUES (:branchId, :medicineId, :movType, :qty, 'adjustment', :refId, :batchNumber, SYSDATE, 'Manual stock adjustment')`,
            {
              branchId: prev.BRANCH_ID,
              medicineId: prev.MEDICINE_ID,
              movType: diff > 0 ? 'in' : 'out',
              qty: Math.abs(diff),
              refId: id,
              batchNumber: body.batchNumber || prev.BATCH_NUMBER,
            },
            { autoCommit: false }
          );
        }
      });

      res.json({ message: 'Stock updated successfully' });
    } catch (error) { next(error); }
  }
);

export default router;
