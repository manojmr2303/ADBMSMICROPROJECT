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

const saleSchema = z.object({
  branchId: z.coerce.number().int().positive('Branch is required').optional(),
  customerId: z.coerce.number().int().positive().optional().nullable(),
  employeeId: z.coerce.number().int().positive().optional().nullable(),
  discount: z.coerce.number().min(0).default(0),
  tax: z.coerce.number().min(0).default(0),
  paymentMethod: z.string().trim().optional(),
  items: z.array(z.object({
    medicineId: z.coerce.number().int().positive(),
    stockId: z.coerce.number().int().positive().optional(),
    batchId: z.string().trim().optional().nullable(),
    quantity: z.coerce.number().int().positive('Quantity must be >= 1'),
    unitPrice: z.coerce.number().min(0),
    discount: z.coerce.number().min(0).optional(),
  })).min(1, 'At least one medicine item is required'),
});

router.get(
  '/',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Pharmacist', 'Cashier'),
  async (req: AuthRequest, res, next) => {
    try {
      const authBranchId = resolveAuthorizedBranchId(req, req.query.branchId as string | undefined);
      const { status, startDate, endDate, medicineId } = req.query;

      let sql = `SELECT DISTINCT S.SALE_ID, S.BRANCH_ID, S.CUSTOMER_ID, S.EMPLOYEE_ID, S.SALE_DATE,
                        S.TOTAL_AMOUNT, S.DISCOUNT, S.TAX, S.FINAL_AMOUNT, S.STATUS,
                        B.BRANCH_NAME, C.FULL_NAME AS CUSTOMER_NAME, E.EMPLOYEE_NAME
                 FROM SALES S
                 LEFT JOIN BRANCH B ON S.BRANCH_ID = B.BRANCH_ID
                 LEFT JOIN CUSTOMER C ON S.CUSTOMER_ID = C.CUSTOMER_ID
                 LEFT JOIN EMPLOYEE E ON S.EMPLOYEE_ID = E.EMPLOYEE_ID`;
      if (medicineId) {
        sql += ` JOIN SALE_DETAIL SD ON S.SALE_ID = SD.SALE_ID`;
      }
      sql += ` WHERE 1=1`;
      const binds: any = {};

      if (authBranchId !== null) {
        sql += ` AND S.BRANCH_ID = :branchId`;
        binds.branchId = authBranchId;
      }
      if (status && String(status) !== 'all') {
        sql += ` AND LOWER(S.STATUS) = LOWER(:status)`;
        binds.status = String(status);
      }
      if (startDate && String(startDate).trim()) {
        sql += ` AND TRUNC(S.SALE_DATE) >= TO_DATE(:startDate, 'YYYY-MM-DD')`;
        binds.startDate = String(startDate).slice(0, 10);
      }
      if (endDate && String(endDate).trim()) {
        sql += ` AND TRUNC(S.SALE_DATE) <= TO_DATE(:endDate, 'YYYY-MM-DD')`;
        binds.endDate = String(endDate).slice(0, 10);
      }
      if (medicineId && Number(medicineId) > 0) {
        sql += ` AND SD.MEDICINE_ID = :medicineId`;
        binds.medicineId = Number(medicineId);
      }

      sql += ` ORDER BY S.SALE_DATE DESC, S.SALE_ID DESC`;
      const sales = await executeQuery(sql, binds);
      res.json(sales);
    } catch (error) { next(error); }
  }
);

router.get(
  '/:id',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Pharmacist', 'Cashier'),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      const sales = await executeQuery<any>(`SELECT * FROM SALES WHERE SALE_ID = :id`, { id });
      if (sales.length === 0) return res.status(404).json({ error: 'Sale not found' });
      assertBranchOwnership(req, sales[0].BRANCH_ID, 'sale');

      const details = await executeQuery(
        `SELECT SD.*, M.MEDICINE_NAME FROM SALE_DETAIL SD JOIN MEDICINE M ON SD.MEDICINE_ID = M.MEDICINE_ID WHERE SD.SALE_ID = :id`,
        { id }
      );

      res.json({ ...sales[0], details });
    } catch (error) { next(error); }
  }
);

router.post(
  '/',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Pharmacist', 'Cashier'),
  async (req: AuthRequest, res, next) => {
    try {
      const data = saleSchema.parse(req.body);
      const targetBranchId = resolveAuthorizedBranchId(req, data.branchId ?? null);
      if (!targetBranchId) {
        throw new AppError(400, 'Branch ID is required for creating a sale');
      }

      const saleId = await executeTransaction(async (conn) => {
        if (data.customerId && !req.user!.isHeadAdmin) {
          const custRes = await conn.execute(
            `SELECT BRANCH_ID FROM CUSTOMER WHERE CUSTOMER_ID = :cid`,
            { cid: data.customerId },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
          );
          if (!custRes.rows || custRes.rows.length === 0) {
            throw new AppError(404, 'Customer not found');
          }
          const custBranch = (custRes.rows[0] as any).BRANCH_ID;
          if (Number(custBranch) !== targetBranchId) {
            throw new AppError(403, 'Access denied: cannot bill a customer registered to another branch');
          }
        }

        const totalAmount = data.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
        const finalAmount = Math.max(0, totalAmount - data.discount + data.tax);

        let empId = data.employeeId || null;
        if (!empId) {
          const empRes = await conn.execute(
            `SELECT EMPLOYEE_ID FROM EMPLOYEE WHERE BRANCH_ID = :branchId AND ROWNUM = 1`,
            { branchId: targetBranchId },
            { outFormat: oracledb.OUT_FORMAT_OBJECT }
          );
          empId = (empRes.rows?.[0] as any)?.EMPLOYEE_ID || 1;
        }

        const saleResult = await conn.execute(
          `INSERT INTO SALES (BRANCH_ID, CUSTOMER_ID, EMPLOYEE_ID, SALE_DATE, TOTAL_AMOUNT, DISCOUNT, TAX, FINAL_AMOUNT, STATUS)
           VALUES (:branchId, :customerId, :employeeId, SYSDATE, :totalAmount, :discount, :tax, :finalAmount, 'completed')
           RETURNING SALE_ID INTO :saleId`,
          {
            branchId: targetBranchId,
            customerId: data.customerId || null,
            employeeId: empId,
            totalAmount,
            discount: data.discount,
            tax: data.tax,
            finalAmount,
            saleId: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT },
          },
          { autoCommit: false }
        );

        const newSaleId = (saleResult.outBinds as any).saleId[0];

        for (const item of data.items) {
          const stockQuery = item.stockId
            ? `SELECT STOCK_ID, BRANCH_ID, AVAILABLE_QUANTITY, REORDER_LEVEL, BATCH_NUMBER FROM BRANCH_STOCK WHERE STOCK_ID = :stockId FOR UPDATE`
            : `SELECT STOCK_ID, BRANCH_ID, AVAILABLE_QUANTITY, REORDER_LEVEL, BATCH_NUMBER FROM BRANCH_STOCK WHERE BRANCH_ID = :branchId AND MEDICINE_ID = :medicineId ORDER BY AVAILABLE_QUANTITY DESC, BATCH_EXPIRY_DATE ASC NULLS LAST FOR UPDATE`;

          const stockBinds = item.stockId
            ? { stockId: item.stockId }
            : { branchId: targetBranchId, medicineId: item.medicineId };

          const stockRes = await conn.execute(stockQuery, stockBinds, { outFormat: oracledb.OUT_FORMAT_OBJECT });

          let batchNumber = item.batchId || 'DEFAULT';
          if (stockRes.rows && stockRes.rows.length > 0) {
            const stockRow = stockRes.rows[0] as any;
            if (Number(stockRow.BRANCH_ID) !== targetBranchId) {
              throw new AppError(403, 'Stock item does not belong to target branch');
            }
            if (Number(stockRow.AVAILABLE_QUANTITY) < item.quantity) {
              throw new AppError(400, `Insufficient stock in branch for medicine ID ${item.medicineId} (available: ${stockRow.AVAILABLE_QUANTITY})`);
            }
            batchNumber = stockRow.BATCH_NUMBER || batchNumber;
            const newQty = Number(stockRow.AVAILABLE_QUANTITY) - item.quantity;
            const newStatus = newQty <= 0 ? 'out-of-stock' : newQty <= (stockRow.REORDER_LEVEL || 10) ? 'low-stock' : 'in-stock';

            await conn.execute(
              `UPDATE BRANCH_STOCK SET AVAILABLE_QUANTITY = :newQty, STOCK_STATUS = :newStatus, LAST_STOCK_UPDATE = SYSDATE WHERE STOCK_ID = :stockId`,
              { newQty, newStatus, stockId: stockRow.STOCK_ID },
              { autoCommit: false }
            );

            await conn.execute(
              `INSERT INTO STOCK_MOVEMENT (BRANCH_ID, MEDICINE_ID, MOVEMENT_TYPE, QUANTITY, REFERENCE_TYPE, REFERENCE_ID, BATCH_NUMBER, MOVEMENT_DATE, NOTES)
               VALUES (:branchId, :medicineId, 'out', :quantity, 'sale', :saleId, :batchNumber, SYSDATE, 'POS sale deduction')`,
              { branchId: targetBranchId, medicineId: item.medicineId, quantity: item.quantity, saleId: newSaleId, batchNumber },
              { autoCommit: false }
            );
          } else {
            throw new AppError(400, `No stock record found in branch for medicine ID ${item.medicineId}`);
          }

          const subtotal = item.quantity * item.unitPrice - (item.discount || 0);
          await conn.execute(
            `INSERT INTO SALE_DETAIL (SALE_ID, MEDICINE_ID, BATCH_ID, QUANTITY, UNIT_PRICE, DISCOUNT, SUBTOTAL)
             VALUES (:saleId, :medicineId, :batchId, :quantity, :unitPrice, :itemDiscount, :subtotal)`,
            {
              saleId: newSaleId,
              medicineId: item.medicineId,
              batchId: batchNumber,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              itemDiscount: item.discount || 0,
              subtotal,
            },
            { autoCommit: false }
          );
        }

        if (data.paymentMethod) {
          await conn.execute(
            `INSERT INTO PAYMENT (SALE_ID, PAYMENT_METHOD, AMOUNT, PAYMENT_DATE, STATUS, TRANSACTION_REFERENCE)
             VALUES (:saleId, :paymentMethod, :amount, SYSDATE, 'completed', :ref)`,
            {
              saleId: newSaleId,
              paymentMethod: data.paymentMethod.toLowerCase(),
              amount: finalAmount,
              ref: `POS-${newSaleId}-${Date.now()}`,
            },
            { autoCommit: false }
          );
        }

        return newSaleId;
      });

      res.status(201).json({ message: 'Sale completed and saved to Oracle', saleId });
    } catch (error) { next(error); }
  }
);

export default router;
