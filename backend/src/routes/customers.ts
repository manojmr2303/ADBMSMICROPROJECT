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

const customerSchema = z.object({
  fullName: z.string().trim().min(1, 'Full name is required').max(100),
  phone: z.string().trim().max(20).optional().nullable(),
  email: z.string().trim().max(100).optional().nullable(),
  address: z.string().trim().max(200).optional().nullable(),
  branchId: z.coerce.number().int().positive().optional().nullable(),
  status: z.string().trim().optional(),
});

router.get(
  '/',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Pharmacist', 'Cashier'),
  async (req: AuthRequest, res, next) => {
    try {
      const authBranchId = resolveAuthorizedBranchId(req, req.query.branchId as string | undefined);
      let sql = `SELECT C.CUSTOMER_ID, C.FULL_NAME, C.PHONE, C.EMAIL, C.ADDRESS,
                        C.DATE_OF_REGISTRATION, C.STATUS, C.BRANCH_ID, B.BRANCH_NAME
                 FROM CUSTOMER C
                 LEFT JOIN BRANCH B ON C.BRANCH_ID = B.BRANCH_ID`;
      const binds: any = {};
      if (authBranchId !== null) {
        sql += ` WHERE C.BRANCH_ID = :branchId`;
        binds.branchId = authBranchId;
      }
      sql += ` ORDER BY C.CUSTOMER_ID`;

      const customers = await executeQuery(sql, binds);
      res.json(customers);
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
      const customers = await executeQuery<any>(
        `SELECT C.*, B.BRANCH_NAME FROM CUSTOMER C LEFT JOIN BRANCH B ON C.BRANCH_ID = B.BRANCH_ID WHERE C.CUSTOMER_ID = :id`,
        { id }
      );
      if (customers.length === 0) return res.status(404).json({ error: 'Customer not found' });
      assertBranchOwnership(req, customers[0].BRANCH_ID, 'customer');
      res.json(customers[0]);
    } catch (error) { next(error); }
  }
);

router.post(
  '/',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Pharmacist', 'Cashier'),
  async (req: AuthRequest, res, next) => {
    try {
      const data = customerSchema.parse(req.body);
      const authBranchId = resolveAuthorizedBranchId(req, data.branchId ?? null);

      const result = await executeNonQuery(
        `INSERT INTO CUSTOMER (FULL_NAME, PHONE, EMAIL, ADDRESS, DATE_OF_REGISTRATION, STATUS, BRANCH_ID)
         VALUES (:fullName, :phone, :email, :address, SYSDATE, :status, :branchId)
         RETURNING CUSTOMER_ID INTO :customerId`,
        {
          fullName: data.fullName,
          phone: data.phone || null,
          email: data.email || null,
          address: data.address || null,
          status: data.status || 'active',
          branchId: authBranchId,
          customerId: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT },
        }
      );
      const customerId = (result.outBinds as any)?.customerId?.[0];
      res.status(201).json({ message: 'Customer created successfully', customerId });
    } catch (error) { next(error); }
  }
);

router.put(
  '/:id',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Pharmacist', 'Cashier'),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      const existing = await executeQuery<any>(`SELECT BRANCH_ID FROM CUSTOMER WHERE CUSTOMER_ID = :id`, { id });
      if (existing.length === 0) return res.status(404).json({ error: 'Customer not found' });
      assertBranchOwnership(req, existing[0].BRANCH_ID, 'customer');

      const data = customerSchema.parse(req.body);
      const targetBranchId = req.user!.isHeadAdmin
        ? (data.branchId ?? existing[0].BRANCH_ID)
        : existing[0].BRANCH_ID;

      await executeNonQuery(
        `UPDATE CUSTOMER
         SET FULL_NAME = :fullName,
             PHONE = :phone,
             EMAIL = :email,
             ADDRESS = :address,
             BRANCH_ID = :branchId,
             STATUS = :status
         WHERE CUSTOMER_ID = :id`,
        {
          id,
          fullName: data.fullName,
          phone: data.phone || null,
          email: data.email || null,
          address: data.address || null,
          branchId: targetBranchId,
          status: data.status || 'active',
        }
      );
      res.json({ message: 'Customer updated successfully' });
    } catch (error) { next(error); }
  }
);

router.delete(
  '/:id',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager'),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      const existing = await executeQuery<any>(`SELECT BRANCH_ID FROM CUSTOMER WHERE CUSTOMER_ID = :id`, { id });
      if (existing.length === 0) return res.status(404).json({ error: 'Customer not found' });
      assertBranchOwnership(req, existing[0].BRANCH_ID, 'customer');

      await executeNonQuery(`DELETE FROM CUSTOMER WHERE CUSTOMER_ID = :id`, { id });
      res.json({ message: 'Customer deleted successfully' });
    } catch (error) { next(error); }
  }
);

export default router;
