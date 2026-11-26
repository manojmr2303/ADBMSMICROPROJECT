import { Router } from 'express';
import { z } from 'zod';
import oracledb from 'oracledb';
import { executeQuery, executeNonQuery } from '../config/database';
import {
  authenticateToken,
  authorizeRoles,
  resolveAuthorizedBranchId,
  assertBranchOwnership,
  AuthRequest,
} from '../middleware/auth';

const router = Router();

const paymentSchema = z.object({
  saleId: z.coerce.number().int().positive('Valid sale ID is required'),
  paymentMethod: z.enum(['cash', 'card', 'upi', 'insurance', 'Cash', 'Card', 'UPI', 'Insurance']),
  amount: z.coerce.number().positive('Amount must be > 0'),
  transactionReference: z.string().trim().max(100).optional().nullable(),
  status: z.string().trim().optional(),
});

router.get(
  '/',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Pharmacist', 'Cashier'),
  async (req: AuthRequest, res, next) => {
    try {
      const authBranchId = resolveAuthorizedBranchId(req, req.query.branchId as string | undefined);
      const { status, startDate, endDate } = req.query;

      let sql = `SELECT P.PAYMENT_ID, P.SALE_ID, P.PAYMENT_METHOD, P.AMOUNT, P.PAYMENT_DATE,
                        P.STATUS, P.TRANSACTION_REFERENCE, S.BRANCH_ID, B.BRANCH_NAME,
                        C.FULL_NAME AS CUSTOMER_NAME
                 FROM PAYMENT P
                 JOIN SALES S ON P.SALE_ID = S.SALE_ID
                 LEFT JOIN BRANCH B ON S.BRANCH_ID = B.BRANCH_ID
                 LEFT JOIN CUSTOMER C ON S.CUSTOMER_ID = C.CUSTOMER_ID
                 WHERE 1=1`;
      const binds: any = {};

      if (authBranchId !== null) {
        sql += ` AND S.BRANCH_ID = :branchId`;
        binds.branchId = authBranchId;
      }
      if (status && String(status) !== 'all') {
        sql += ` AND LOWER(P.STATUS) = LOWER(:status)`;
        binds.status = String(status);
      }
      if (startDate && String(startDate).trim()) {
        sql += ` AND TRUNC(P.PAYMENT_DATE) >= TO_DATE(:startDate, 'YYYY-MM-DD')`;
        binds.startDate = String(startDate).slice(0, 10);
      }
      if (endDate && String(endDate).trim()) {
        sql += ` AND TRUNC(P.PAYMENT_DATE) <= TO_DATE(:endDate, 'YYYY-MM-DD')`;
        binds.endDate = String(endDate).slice(0, 10);
      }

      sql += ` ORDER BY P.PAYMENT_DATE DESC, P.PAYMENT_ID DESC`;
      const payments = await executeQuery(sql, binds);
      res.json(payments);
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
      const payments = await executeQuery<any>(
        `SELECT P.*, S.BRANCH_ID FROM PAYMENT P JOIN SALES S ON P.SALE_ID = S.SALE_ID WHERE P.PAYMENT_ID = :id`,
        { id }
      );
      if (payments.length === 0) return res.status(404).json({ error: 'Payment not found' });
      assertBranchOwnership(req, payments[0].BRANCH_ID, 'payment');
      res.json(payments[0]);
    } catch (error) { next(error); }
  }
);

router.post(
  '/',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Pharmacist', 'Cashier'),
  async (req: AuthRequest, res, next) => {
    try {
      const data = paymentSchema.parse(req.body);

      const sales = await executeQuery<any>(
        `SELECT BRANCH_ID FROM SALES WHERE SALE_ID = :saleId`,
        { saleId: data.saleId }
      );
      if (sales.length === 0) return res.status(404).json({ error: 'Sale not found' });
      assertBranchOwnership(req, sales[0].BRANCH_ID, 'sale');

      const result = await executeNonQuery(
        `INSERT INTO PAYMENT (SALE_ID, PAYMENT_METHOD, AMOUNT, PAYMENT_DATE, STATUS, TRANSACTION_REFERENCE)
         VALUES (:saleId, :paymentMethod, :amount, SYSDATE, :status, :transactionReference)
         RETURNING PAYMENT_ID INTO :paymentId`,
        {
          saleId: data.saleId,
          paymentMethod: data.paymentMethod.toLowerCase(),
          amount: data.amount,
          status: data.status || 'completed',
          transactionReference: data.transactionReference || `TXN-${Date.now()}`,
          paymentId: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT },
        }
      );
      const paymentId = (result.outBinds as any)?.paymentId?.[0];
      res.status(201).json({ message: 'Payment recorded successfully', paymentId });
    } catch (error) { next(error); }
  }
);

export default router;
