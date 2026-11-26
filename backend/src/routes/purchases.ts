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
import { AppError } from '../middleware/errorHandler';

const router = Router();

const purchaseSchema = z.object({
  branchId: z.coerce.number().int().positive().optional(),
  supplierId: z.coerce.number().int().positive(),
  expectedDeliveryDate: z.string().trim().optional().nullable(),
  items: z.array(z.object({
    medicineId: z.coerce.number().int().positive(),
    quantity: z.coerce.number().int().positive(),
    unitCost: z.coerce.number().min(0),
    batchNumber: z.string().trim().min(1).max(50),
    expiryDate: z.string().trim().optional().nullable(),
  })).min(1, 'At least one purchase item is required'),
});

router.get(
  '/',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Inventory Staff'),
  async (req: AuthRequest, res, next) => {
    try {
      const authBranchId = resolveAuthorizedBranchId(req, req.query.branchId as string | undefined);
      let sql = `SELECT P.PURCHASE_ID, P.BRANCH_ID, P.SUPPLIER_ID, P.PURCHASE_DATE,
                        P.EXPECTED_DELIVERY_DATE, P.TOTAL_AMOUNT, P.STATUS, P.CREATED_DATE,
                        B.BRANCH_NAME, S.SUPPLIER_NAME
                 FROM PURCHASE P
                 JOIN BRANCH B ON P.BRANCH_ID = B.BRANCH_ID
                 JOIN SUPPLIER S ON P.SUPPLIER_ID = S.SUPPLIER_ID`;
      const binds: any = {};
      if (authBranchId !== null) {
        sql += ` WHERE P.BRANCH_ID = :branchId`;
        binds.branchId = authBranchId;
      }
      sql += ` ORDER BY P.PURCHASE_ID DESC`;

      const purchases = await executeQuery(sql, binds);
      res.json(purchases);
    } catch (error) { next(error); }
  }
);

router.get(
  '/:id',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Inventory Staff'),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      const purchases = await executeQuery<any>(`SELECT * FROM PURCHASE WHERE PURCHASE_ID = :id`, { id });
      if (purchases.length === 0) return res.status(404).json({ error: 'Purchase not found' });
      assertBranchOwnership(req, purchases[0].BRANCH_ID, 'purchase order');

      const details = await executeQuery(
        `SELECT PD.*, M.MEDICINE_NAME FROM PURCHASE_DETAIL PD JOIN MEDICINE M ON PD.MEDICINE_ID = M.MEDICINE_ID WHERE PD.PURCHASE_ID = :id`,
        { id }
      );

      res.json({ ...purchases[0], details });
    } catch (error) { next(error); }
  }
);

router.post(
  '/',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Inventory Staff'),
  async (req: AuthRequest, res, next) => {
    try {
      const data = purchaseSchema.parse(req.body);
      const targetBranchId = resolveAuthorizedBranchId(req, data.branchId ?? null);
      if (!targetBranchId) throw new AppError(400, 'Branch ID is required');

      const totalAmount = data.items.reduce((sum, it) => sum + it.quantity * it.unitCost, 0);

      const purchaseId = await executeTransaction(async (conn) => {
        const expSql = data.expectedDeliveryDate ? `TO_DATE(:expectedDeliveryDate, 'YYYY-MM-DD')` : `SYSDATE + 7`;
        const binds: any = {
          branchId: targetBranchId,
          supplierId: data.supplierId,
          totalAmount,
          createdBy: req.user?.userId || 2,
          purchaseId: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT },
        };
        if (data.expectedDeliveryDate) binds.expectedDeliveryDate = data.expectedDeliveryDate.slice(0, 10);

        const purchaseResult = await conn.execute(
          `INSERT INTO PURCHASE (BRANCH_ID, SUPPLIER_ID, PURCHASE_DATE, EXPECTED_DELIVERY_DATE, TOTAL_AMOUNT, STATUS, CREATED_BY, CREATED_DATE)
           VALUES (:branchId, :supplierId, SYSDATE, ${expSql}, :totalAmount, 'pending', :createdBy, SYSDATE)
           RETURNING PURCHASE_ID INTO :purchaseId`,
          binds,
          { autoCommit: false }
        );

        const newId = (purchaseResult.outBinds as any).purchaseId[0];

        for (const item of data.items) {
          const subtotal = item.quantity * item.unitCost;
          const itemExpSql = item.expiryDate ? `TO_DATE(:expiryDate, 'YYYY-MM-DD')` : `ADD_MONTHS(SYSDATE, 12)`;
          const itemBinds: any = {
            purchaseId: newId,
            medicineId: item.medicineId,
            quantity: item.quantity,
            unitCost: item.unitCost,
            subtotal,
            batchNumber: item.batchNumber,
          };
          if (item.expiryDate) itemBinds.expiryDate = item.expiryDate.slice(0, 10);

          await conn.execute(
            `INSERT INTO PURCHASE_DETAIL (PURCHASE_ID, MEDICINE_ID, QUANTITY, UNIT_COST, SUBTOTAL, BATCH_NUMBER, EXPIRY_DATE)
             VALUES (:purchaseId, :medicineId, :quantity, :unitCost, :subtotal, :batchNumber, ${itemExpSql})`,
            itemBinds,
            { autoCommit: false }
          );
        }

        return newId;
      });

      res.status(201).json({ message: 'Purchase created successfully', purchaseId });
    } catch (error) { next(error); }
  }
);

router.put(
  '/:id/receive',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Inventory Staff'),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);

      await executeTransaction(async (conn) => {
        const pRes = await conn.execute(
          `SELECT BRANCH_ID, STATUS FROM PURCHASE WHERE PURCHASE_ID = :id FOR UPDATE`,
          { id },
          { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );
        if (!pRes.rows || pRes.rows.length === 0) {
          throw new AppError(404, 'Purchase not found');
        }
        const purchase = pRes.rows[0] as any;
        assertBranchOwnership(req, purchase.BRANCH_ID, 'purchase order');

        if (String(purchase.STATUS).toLowerCase() === 'received') {
          throw new AppError(409, 'Purchase has already been received');
        }

        await conn.execute(
          `UPDATE PURCHASE SET STATUS = 'received' WHERE PURCHASE_ID = :id`,
          { id },
          { autoCommit: false }
        );

        const details = await conn.execute(
          `SELECT DETAIL_ID, MEDICINE_ID, QUANTITY, BATCH_NUMBER, EXPIRY_DATE FROM PURCHASE_DETAIL WHERE PURCHASE_ID = :id`,
          { id },
          { outFormat: oracledb.OUT_FORMAT_OBJECT }
        );

        for (const detail of (details.rows || []) as any[]) {
          await conn.execute(
            `MERGE INTO BRANCH_STOCK BS
             USING (SELECT :branchId AS BRANCH_ID, :medicineId AS MEDICINE_ID, :quantity AS QUANTITY, :batchNumber AS BATCH_NUMBER, :expiryDate AS EXPIRY_DATE FROM DUAL) S
             ON (BS.BRANCH_ID = S.BRANCH_ID AND BS.MEDICINE_ID = S.MEDICINE_ID AND BS.BATCH_NUMBER = S.BATCH_NUMBER)
             WHEN MATCHED THEN UPDATE SET BS.AVAILABLE_QUANTITY = BS.AVAILABLE_QUANTITY + S.QUANTITY, BS.STOCK_STATUS = 'in-stock', BS.LAST_STOCK_UPDATE = SYSDATE
             WHEN NOT MATCHED THEN INSERT (BRANCH_ID, MEDICINE_ID, AVAILABLE_QUANTITY, RESERVED_QUANTITY, REORDER_LEVEL, BATCH_NUMBER, BATCH_EXPIRY_DATE, LAST_STOCK_UPDATE, STOCK_STATUS)
               VALUES (S.BRANCH_ID, S.MEDICINE_ID, S.QUANTITY, 0, 10, S.BATCH_NUMBER, S.EXPIRY_DATE, SYSDATE, 'in-stock')`,
            {
              branchId: purchase.BRANCH_ID,
              medicineId: detail.MEDICINE_ID,
              quantity: detail.QUANTITY,
              batchNumber: detail.BATCH_NUMBER,
              expiryDate: detail.EXPIRY_DATE,
            },
            { autoCommit: false }
          );

          await conn.execute(
            `INSERT INTO STOCK_MOVEMENT (BRANCH_ID, MEDICINE_ID, MOVEMENT_TYPE, QUANTITY, REFERENCE_TYPE, REFERENCE_ID, BATCH_NUMBER, MOVEMENT_DATE, NOTES)
             VALUES (:branchId, :medicineId, 'in', :quantity, 'purchase', :id, :batchNumber, SYSDATE, 'Purchase order received')`,
            {
              branchId: purchase.BRANCH_ID,
              medicineId: detail.MEDICINE_ID,
              quantity: detail.QUANTITY,
              id,
              batchNumber: detail.BATCH_NUMBER,
            },
            { autoCommit: false }
          );
        }
      });

      res.json({ message: 'Purchase received and stock updated successfully' });
    } catch (error) { next(error); }
  }
);

export default router;
