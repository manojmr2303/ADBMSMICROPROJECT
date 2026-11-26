import { Router } from 'express';
import { z } from 'zod';
import oracledb from 'oracledb';
import { executeQuery, executeTransaction } from '../config/database';
import {
  authenticateToken,
  authorizeRoles,
  requireHeadAdmin,
  resolveAuthorizedBranchId,
  AuthRequest,
} from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { logAuditInConn } from '../utils/audit';

const router = Router();

function computeStockStatus(avail: number, reorder: number): string {
  if (avail <= 0) return 'out-of-stock';
  if (avail <= reorder) return 'low-stock';
  return 'in-stock';
}

// GET /api/transfers
router.get('/', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const authBranchId = resolveAuthorizedBranchId(req, req.query.branchId as string | undefined);
    const { status } = req.query;

    let sql = `SELECT ST.TRANSFER_ID, ST.TRANSFER_CODE, ST.FROM_BRANCH_ID, ST.TO_BRANCH_ID,
                      ST.MEDICINE_ID, ST.QUANTITY, ST.BATCH_NUMBER, ST.STATUS,
                      ST.NOTES, ST.REJECTION_REASON,
                      ST.REQUESTED_AT, ST.APPROVED_AT, ST.DISPATCHED_AT, ST.RECEIVED_AT, ST.UPDATED_AT,
                      FB.BRANCH_NAME AS FROM_BRANCH_NAME, FB.BRANCH_CODE AS FROM_BRANCH_CODE, FB.CITY AS FROM_CITY,
                      TB.BRANCH_NAME AS TO_BRANCH_NAME, TB.BRANCH_CODE AS TO_BRANCH_CODE, TB.CITY AS TO_CITY,
                      M.MEDICINE_NAME, M.GENERIC_NAME, M.SKU, M.UNIT_PRICE,
                      RU.FULL_NAME AS REQUESTED_BY_NAME,
                      AU.FULL_NAME AS APPROVED_BY_NAME,
                      DU.FULL_NAME AS DISPATCHED_BY_NAME,
                      RCU.FULL_NAME AS RECEIVED_BY_NAME
               FROM STOCK_TRANSFER ST
               JOIN BRANCH FB ON ST.FROM_BRANCH_ID = FB.BRANCH_ID
               JOIN BRANCH TB ON ST.TO_BRANCH_ID = TB.BRANCH_ID
               JOIN MEDICINE M ON ST.MEDICINE_ID = M.MEDICINE_ID
               LEFT JOIN APP_USER RU ON ST.REQUESTED_BY = RU.USER_ID
               LEFT JOIN APP_USER AU ON ST.APPROVED_BY = AU.USER_ID
               LEFT JOIN APP_USER DU ON ST.DISPATCHED_BY = DU.USER_ID
               LEFT JOIN APP_USER RCU ON ST.RECEIVED_BY = RCU.USER_ID
               WHERE 1=1`;
    const binds: any = {};

    if (authBranchId !== null) {
      sql += ` AND (ST.FROM_BRANCH_ID = :branchId OR ST.TO_BRANCH_ID = :branchId)`;
      binds.branchId = authBranchId;
    }
    if (status && String(status) !== 'all') {
      sql += ` AND UPPER(ST.STATUS) = UPPER(:status)`;
      binds.status = String(status);
    }

    sql += ` ORDER BY ST.REQUESTED_AT DESC, ST.TRANSFER_ID DESC`;
    const transfers = await executeQuery(sql, binds);
    res.json(transfers);
  } catch (error) { next(error); }
});

// POST /api/transfers - Create inter-branch stock transfer request (status = PENDING, does NOT alter stock)
router.post(
  '/',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Pharmacist', 'Inventory Staff'),
  async (req: AuthRequest, res, next) => {
    try {
      const data = z.object({
        fromBranchId: z.coerce.number().int().positive('Source branch is required'),
        toBranchId: z.coerce.number().int().positive().optional(),
        medicineId: z.coerce.number().int().positive('Medicine is required'),
        quantity: z.coerce.number().int().positive('Quantity must be > 0'),
        notes: z.string().trim().max(450).optional().nullable(),
      }).parse(req.body);

      // Destination branch: Head Admin chooses, Branch user is restricted to their own branch
      const toBranchId = resolveAuthorizedBranchId(req, data.toBranchId ?? null);
      if (!toBranchId) {
        throw new AppError(400, 'Destination branch is required');
      }
      if (Number(data.fromBranchId) === Number(toBranchId)) {
        throw new AppError(400, 'Source branch and destination branch must be different');
      }

      const created = await executeTransaction(async (conn) => {
        const stockRes = await conn.execute(
          `SELECT NVL(SUM(AVAILABLE_QUANTITY), 0) AS AVAIL
           FROM BRANCH_STOCK
           WHERE BRANCH_ID = :fromBranchId AND MEDICINE_ID = :medicineId`,
          { fromBranchId: data.fromBranchId, medicineId: data.medicineId },
          { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        const avail = Number((stockRes.rows?.[0] as any)?.AVAIL || 0);
        if (avail < data.quantity) {
          throw new AppError(
            400,
            `Insufficient available stock at source branch (available: ${avail}, requested: ${data.quantity})`
          );
        }

        const seqRes = await conn.execute(
          `SELECT SQ_STOCK_TRANSFER.NEXTVAL AS ID FROM DUAL`,
          {},
          { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        const transferId = Number((seqRes.rows?.[0] as any).ID);
        const transferCode = `TRF-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(transferId).padStart(4, '0')}`;

        await conn.execute(
          `INSERT INTO STOCK_TRANSFER (TRANSFER_ID, TRANSFER_CODE, FROM_BRANCH_ID, TO_BRANCH_ID, MEDICINE_ID, QUANTITY, STATUS, REQUESTED_BY, NOTES, REQUESTED_AT, UPDATED_AT)
           VALUES (:transferId, :transferCode, :fromBranchId, :toBranchId, :medicineId, :quantity, 'PENDING', :requestedBy, :notes, SYSTIMESTAMP, SYSTIMESTAMP)`,
          {
            transferId,
            transferCode,
            fromBranchId: data.fromBranchId,
            toBranchId,
            medicineId: data.medicineId,
            quantity: data.quantity,
            requestedBy: req.user!.userId,
            notes: data.notes || null,
          },
          { autoCommit: false }
        );

        await logAuditInConn(conn, {
          userId: req.user!.userId,
          actionName: 'TRANSFER_REQUESTED',
          entityName: 'STOCK_TRANSFER',
          entityId: transferId,
          details: `${transferCode}: Requested ${data.quantity} of med ${data.medicineId} from branch ${data.fromBranchId} -> ${toBranchId}`,
          ipAddress: req.ip,
        });

        return { transferId, transferCode };
      });

      res.status(201).json({ message: 'Stock transfer request created (PENDING approval)', ...created });
    } catch (error) { next(error); }
  }
);

// PUT /api/transfers/:id/approve - Head Admin only
router.put('/:id/approve', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);

    await executeTransaction(async (conn) => {
      const trRes = await conn.execute(
        `SELECT * FROM STOCK_TRANSFER WHERE TRANSFER_ID = :id FOR UPDATE`,
        { id },
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
      if (!trRes.rows || trRes.rows.length === 0) throw new AppError(404, 'Transfer request not found');
      const tr = trRes.rows[0] as any;

      if (tr.STATUS !== 'PENDING') {
        throw new AppError(409, `Cannot approve transfer because current status is ${tr.STATUS}`);
      }

      const stockRes = await conn.execute(
        `SELECT NVL(SUM(AVAILABLE_QUANTITY), 0) AS AVAIL FROM BRANCH_STOCK WHERE BRANCH_ID = :b AND MEDICINE_ID = :m`,
        { b: tr.FROM_BRANCH_ID, m: tr.MEDICINE_ID },
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
      const avail = Number((stockRes.rows?.[0] as any)?.AVAIL || 0);
      if (avail < Number(tr.QUANTITY)) {
        throw new AppError(400, `Source branch now only has ${avail} units available (requested ${tr.QUANTITY})`);
      }

      await conn.execute(
        `UPDATE STOCK_TRANSFER
         SET STATUS = 'APPROVED', APPROVED_BY = :userId, APPROVED_AT = SYSTIMESTAMP, UPDATED_AT = SYSTIMESTAMP
         WHERE TRANSFER_ID = :id`,
        { id, userId: req.user!.userId },
        { autoCommit: false }
      );

      await logAuditInConn(conn, {
        userId: req.user!.userId,
        actionName: 'TRANSFER_APPROVED',
        entityName: 'STOCK_TRANSFER',
        entityId: id,
        details: `Approved ${tr.TRANSFER_CODE}`,
        ipAddress: req.ip,
      });
    });

    res.json({ message: 'Stock transfer approved. Ready for dispatch by source branch.' });
  } catch (error) { next(error); }
});

// PUT /api/transfers/:id/reject - Head Admin or Source Branch Admin
router.put(
  '/:id/reject',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager'),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      const reason = String(req.body.reason || 'Rejected').trim().slice(0, 450);

      await executeTransaction(async (conn) => {
        const trRes = await conn.execute(
          `SELECT * FROM STOCK_TRANSFER WHERE TRANSFER_ID = :id FOR UPDATE`,
          { id },
          { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        if (!trRes.rows || trRes.rows.length === 0) throw new AppError(404, 'Transfer request not found');
        const tr = trRes.rows[0] as any;

        if (!req.user!.isHeadAdmin && Number(req.user!.branchId) !== Number(tr.FROM_BRANCH_ID)) {
          throw new AppError(403, 'Only Head Admin or the source branch can reject this transfer');
        }
        if (tr.STATUS !== 'PENDING' && tr.STATUS !== 'APPROVED') {
          throw new AppError(409, `Cannot reject transfer in ${tr.STATUS} state`);
        }

        await conn.execute(
          `UPDATE STOCK_TRANSFER
           SET STATUS = 'REJECTED', REJECTION_REASON = :reason, UPDATED_AT = SYSTIMESTAMP
           WHERE TRANSFER_ID = :id`,
          { id, reason },
          { autoCommit: false }
        );

        await logAuditInConn(conn, {
          userId: req.user!.userId,
          actionName: 'TRANSFER_REJECTED',
          entityName: 'STOCK_TRANSFER',
          entityId: id,
          details: `Rejected ${tr.TRANSFER_CODE}: ${reason}`,
          ipAddress: req.ip,
        });
      });

      res.json({ message: 'Stock transfer rejected' });
    } catch (error) { next(error); }
  }
);

// PUT /api/transfers/:id/cancel - Head Admin or Requesting Destination Branch
router.put(
  '/:id/cancel',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Pharmacist', 'Inventory Staff'),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      await executeTransaction(async (conn) => {
        const trRes = await conn.execute(
          `SELECT * FROM STOCK_TRANSFER WHERE TRANSFER_ID = :id FOR UPDATE`,
          { id },
          { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        if (!trRes.rows || trRes.rows.length === 0) throw new AppError(404, 'Transfer request not found');
        const tr = trRes.rows[0] as any;

        if (!req.user!.isHeadAdmin && Number(req.user!.branchId) !== Number(tr.TO_BRANCH_ID)) {
          throw new AppError(403, 'Only Head Admin or requesting branch can cancel this transfer');
        }
        if (tr.STATUS !== 'PENDING' && tr.STATUS !== 'APPROVED') {
          throw new AppError(409, `Cannot cancel transfer once status is ${tr.STATUS}`);
        }

        await conn.execute(
          `UPDATE STOCK_TRANSFER SET STATUS = 'CANCELLED', UPDATED_AT = SYSTIMESTAMP WHERE TRANSFER_ID = :id`,
          { id },
          { autoCommit: false }
        );
      });
      res.json({ message: 'Stock transfer cancelled' });
    } catch (error) { next(error); }
  }
);

// PUT /api/transfers/:id/dispatch - Source Branch or Head Admin dispatches approved transfer (deducts source stock)
router.put(
  '/:id/dispatch',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Inventory Staff'),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);

      await executeTransaction(async (conn) => {
        const trRes = await conn.execute(
          `SELECT * FROM STOCK_TRANSFER WHERE TRANSFER_ID = :id FOR UPDATE`,
          { id },
          { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        if (!trRes.rows || trRes.rows.length === 0) throw new AppError(404, 'Transfer request not found');
        const tr = trRes.rows[0] as any;

        if (!req.user!.isHeadAdmin && Number(req.user!.branchId) !== Number(tr.FROM_BRANCH_ID)) {
          throw new AppError(403, 'Access denied: only Head Admin or the source branch can dispatch this transfer');
        }
        if (tr.STATUS !== 'APPROVED') {
          throw new AppError(409, `Transfer must be APPROVED before dispatch (current status: ${tr.STATUS})`);
        }

        const stockRowsRes = await conn.execute(
          `SELECT STOCK_ID, AVAILABLE_QUANTITY, REORDER_LEVEL, BATCH_NUMBER
           FROM BRANCH_STOCK
           WHERE BRANCH_ID = :fromBranchId AND MEDICINE_ID = :medicineId AND AVAILABLE_QUANTITY > 0
           ORDER BY BATCH_EXPIRY_DATE ASC NULLS LAST, STOCK_ID ASC
           FOR UPDATE`,
          { fromBranchId: tr.FROM_BRANCH_ID, medicineId: tr.MEDICINE_ID },
          { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        const rows = (stockRowsRes.rows || []) as any[];
        const totalAvail = rows.reduce((s, r) => s + Number(r.AVAILABLE_QUANTITY || 0), 0);
        const qtyNeeded = Number(tr.QUANTITY);

        if (totalAvail < qtyNeeded) {
          throw new AppError(400, `Insufficient stock at source branch during dispatch (available: ${totalAvail}, needed: ${qtyNeeded})`);
        }

        let remaining = qtyNeeded;
        let firstBatchUsed: string | null = null;

        for (const row of rows) {
          if (remaining <= 0) break;
          const rowAvail = Number(row.AVAILABLE_QUANTITY || 0);
          const take = Math.min(rowAvail, remaining);
          const newQty = rowAvail - take;
          const reorder = Number(row.REORDER_LEVEL ?? 10);
          const newStatus = computeStockStatus(newQty, reorder);
          if (!firstBatchUsed && row.BATCH_NUMBER) firstBatchUsed = row.BATCH_NUMBER;

          await conn.execute(
            `UPDATE BRANCH_STOCK
             SET AVAILABLE_QUANTITY = :newQty, STOCK_STATUS = :newStatus, LAST_STOCK_UPDATE = SYSDATE
             WHERE STOCK_ID = :stockId`,
            { newQty, newStatus, stockId: row.STOCK_ID },
            { autoCommit: false }
          );

          remaining -= take;
        }

        const batchTag = firstBatchUsed || tr.TRANSFER_CODE;

        await conn.execute(
          `INSERT INTO STOCK_MOVEMENT (BRANCH_ID, MEDICINE_ID, MOVEMENT_TYPE, QUANTITY, REFERENCE_TYPE, REFERENCE_ID, BATCH_NUMBER, MOVEMENT_DATE, NOTES)
           VALUES (:branchId, :medicineId, 'out', :qty, 'transfer', :refId, :batchNumber, SYSDATE, :notes)`,
          {
            branchId: tr.FROM_BRANCH_ID,
            medicineId: tr.MEDICINE_ID,
            qty: qtyNeeded,
            refId: id,
            batchNumber: batchTag,
            notes: `Dispatched ${tr.TRANSFER_CODE} to branch #${tr.TO_BRANCH_ID}`,
          },
          { autoCommit: false }
        );

        await conn.execute(
          `UPDATE STOCK_TRANSFER
           SET STATUS = 'DISPATCHED',
               BATCH_NUMBER = :batchTag,
               DISPATCHED_BY = :userId,
               DISPATCHED_AT = SYSTIMESTAMP,
               UPDATED_AT = SYSTIMESTAMP
           WHERE TRANSFER_ID = :id`,
          { id, batchTag, userId: req.user!.userId },
          { autoCommit: false }
        );

        await logAuditInConn(conn, {
          userId: req.user!.userId,
          actionName: 'TRANSFER_DISPATCHED',
          entityName: 'STOCK_TRANSFER',
          entityId: id,
          details: `Dispatched ${qtyNeeded} units for ${tr.TRANSFER_CODE} from branch ${tr.FROM_BRANCH_ID}`,
          ipAddress: req.ip,
        });
      });

      res.json({ message: 'Stock dispatched from source branch and stock deducted' });
    } catch (error) { next(error); }
  }
);

// PUT /api/transfers/:id/receive - Destination Branch or Head Admin receives dispatched transfer (increases dest stock)
router.put(
  '/:id/receive',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Pharmacist', 'Inventory Staff'),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);

      await executeTransaction(async (conn) => {
        const trRes = await conn.execute(
          `SELECT * FROM STOCK_TRANSFER WHERE TRANSFER_ID = :id FOR UPDATE`,
          { id },
          { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        if (!trRes.rows || trRes.rows.length === 0) throw new AppError(404, 'Transfer request not found');
        const tr = trRes.rows[0] as any;

        if (!req.user!.isHeadAdmin && Number(req.user!.branchId) !== Number(tr.TO_BRANCH_ID)) {
          throw new AppError(403, 'Access denied: only Head Admin or the destination branch can receive this transfer');
        }
        if (tr.STATUS !== 'DISPATCHED') {
          throw new AppError(409, `Transfer must be DISPATCHED before receiving (current status: ${tr.STATUS})`);
        }

        const qty = Number(tr.QUANTITY);
        const batchNumber = tr.BATCH_NUMBER || tr.TRANSFER_CODE;

        // Lock existing destination batch if present, else merge/insert safely under UK_BRANCH_STOCK
        const existingDest = await conn.execute(
          `SELECT STOCK_ID, AVAILABLE_QUANTITY, REORDER_LEVEL
           FROM BRANCH_STOCK
           WHERE BRANCH_ID = :toBranchId AND MEDICINE_ID = :medicineId AND BATCH_NUMBER = :batchNumber
           FOR UPDATE`,
          { toBranchId: tr.TO_BRANCH_ID, medicineId: tr.MEDICINE_ID, batchNumber },
          { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        if (existingDest.rows && existingDest.rows.length > 0) {
          const destRow = existingDest.rows[0] as any;
          const newQty = Number(destRow.AVAILABLE_QUANTITY || 0) + qty;
          const reorder = Number(destRow.REORDER_LEVEL ?? 10);
          const newStatus = computeStockStatus(newQty, reorder);
          await conn.execute(
            `UPDATE BRANCH_STOCK
             SET AVAILABLE_QUANTITY = :newQty, STOCK_STATUS = :newStatus, LAST_STOCK_UPDATE = SYSDATE
             WHERE STOCK_ID = :stockId`,
            { newQty, newStatus, stockId: destRow.STOCK_ID },
            { autoCommit: false }
          );
        } else {
          const newStatus = computeStockStatus(qty, 10);
          await conn.execute(
            `INSERT INTO BRANCH_STOCK (BRANCH_ID, MEDICINE_ID, AVAILABLE_QUANTITY, RESERVED_QUANTITY, REORDER_LEVEL, BATCH_NUMBER, LAST_STOCK_UPDATE, STOCK_STATUS)
             VALUES (:toBranchId, :medicineId, :qty, 0, 10, :batchNumber, SYSDATE, :newStatus)`,
            { toBranchId: tr.TO_BRANCH_ID, medicineId: tr.MEDICINE_ID, qty, batchNumber, newStatus },
            { autoCommit: false }
          );
        }

        await conn.execute(
          `INSERT INTO STOCK_MOVEMENT (BRANCH_ID, MEDICINE_ID, MOVEMENT_TYPE, QUANTITY, REFERENCE_TYPE, REFERENCE_ID, BATCH_NUMBER, MOVEMENT_DATE, NOTES)
           VALUES (:branchId, :medicineId, 'in', :qty, 'transfer', :refId, :batchNumber, SYSDATE, :notes)`,
          {
            branchId: tr.TO_BRANCH_ID,
            medicineId: tr.MEDICINE_ID,
            qty,
            refId: id,
            batchNumber,
            notes: `Received ${tr.TRANSFER_CODE} from branch #${tr.FROM_BRANCH_ID}`,
          },
          { autoCommit: false }
        );

        await conn.execute(
          `UPDATE STOCK_TRANSFER
           SET STATUS = 'RECEIVED',
               RECEIVED_BY = :userId,
               RECEIVED_AT = SYSTIMESTAMP,
               UPDATED_AT = SYSTIMESTAMP
           WHERE TRANSFER_ID = :id`,
          { id, userId: req.user!.userId },
          { autoCommit: false }
        );

        await logAuditInConn(conn, {
          userId: req.user!.userId,
          actionName: 'TRANSFER_RECEIVED',
          entityName: 'STOCK_TRANSFER',
          entityId: id,
          details: `Received ${qty} units for ${tr.TRANSFER_CODE} at branch ${tr.TO_BRANCH_ID}`,
          ipAddress: req.ip,
        });
      });

      res.json({ message: 'Stock received at destination branch and inventory updated' });
    } catch (error) { next(error); }
  }
);

export default router;
