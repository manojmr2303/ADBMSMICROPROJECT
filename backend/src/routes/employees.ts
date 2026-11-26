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

const employeeSchema = z.object({
  employeeName: z.string().trim().min(1, 'Employee name is required').max(100),
  branchId: z.coerce.number().int().positive('Valid branch is required').optional(),
  role: z.string().trim().min(1, 'Role is required').max(50),
  phone: z.string().trim().max(20).optional().nullable(),
  email: z.string().trim().max(100).optional().nullable(),
  joiningDate: z.string().trim().optional().nullable(),
  employmentStatus: z.string().trim().optional(),
});

router.get(
  '/',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager'),
  async (req: AuthRequest, res, next) => {
    try {
      const authBranchId = resolveAuthorizedBranchId(req, req.query.branchId as string | undefined);
      let sql = `SELECT E.EMPLOYEE_ID, E.EMPLOYEE_NAME, E.BRANCH_ID, E.ROLE, E.PHONE, E.EMAIL,
                        E.JOINING_DATE, E.EMPLOYMENT_STATUS, B.BRANCH_NAME
                 FROM EMPLOYEE E
                 LEFT JOIN BRANCH B ON E.BRANCH_ID = B.BRANCH_ID`;
      const binds: any = {};
      if (authBranchId !== null) {
        sql += ` WHERE E.BRANCH_ID = :branchId`;
        binds.branchId = authBranchId;
      }
      sql += ` ORDER BY E.EMPLOYEE_ID`;

      const employees = await executeQuery(sql, binds);
      res.json(employees);
    } catch (error) { next(error); }
  }
);

router.get(
  '/:id',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager'),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      const employees = await executeQuery<any>(`SELECT * FROM EMPLOYEE WHERE EMPLOYEE_ID = :id`, { id });
      if (employees.length === 0) return res.status(404).json({ error: 'Employee not found' });
      assertBranchOwnership(req, employees[0].BRANCH_ID, 'employee');
      res.json(employees[0]);
    } catch (error) { next(error); }
  }
);

router.post(
  '/',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager'),
  async (req: AuthRequest, res, next) => {
    try {
      const data = employeeSchema.parse(req.body);
      const authBranchId = resolveAuthorizedBranchId(req, data.branchId ?? null);
      if (!authBranchId) {
        return res.status(400).json({ error: 'Valid branch is required' });
      }

      const joinDateSql = data.joiningDate ? `TO_DATE(:joiningDate, 'YYYY-MM-DD')` : `SYSDATE`;
      const binds: any = {
        employeeName: data.employeeName,
        branchId: authBranchId,
        role: data.role,
        phone: data.phone || null,
        email: data.email || null,
        employmentStatus: data.employmentStatus || 'active',
        employeeId: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT },
      };
      if (data.joiningDate) binds.joiningDate = data.joiningDate.slice(0, 10);

      const result = await executeNonQuery(
        `INSERT INTO EMPLOYEE (EMPLOYEE_NAME, BRANCH_ID, ROLE, PHONE, EMAIL, JOINING_DATE, EMPLOYMENT_STATUS)
         VALUES (:employeeName, :branchId, :role, :phone, :email, ${joinDateSql}, :employmentStatus)
         RETURNING EMPLOYEE_ID INTO :employeeId`,
        binds
      );
      const employeeId = (result.outBinds as any)?.employeeId?.[0];
      res.status(201).json({ message: 'Employee created successfully', employeeId });
    } catch (error) { next(error); }
  }
);

router.put(
  '/:id',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager'),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      const existing = await executeQuery<any>(`SELECT BRANCH_ID FROM EMPLOYEE WHERE EMPLOYEE_ID = :id`, { id });
      if (existing.length === 0) return res.status(404).json({ error: 'Employee not found' });
      assertBranchOwnership(req, existing[0].BRANCH_ID, 'employee');

      const data = employeeSchema.parse(req.body);
      const targetBranchId = req.user!.isHeadAdmin
        ? (data.branchId ?? existing[0].BRANCH_ID)
        : existing[0].BRANCH_ID;

      const joinDateSql = data.joiningDate ? `TO_DATE(:joiningDate, 'YYYY-MM-DD')` : `JOINING_DATE`;
      const binds: any = {
        id,
        employeeName: data.employeeName,
        branchId: targetBranchId,
        role: data.role,
        phone: data.phone || null,
        email: data.email || null,
        employmentStatus: data.employmentStatus || 'active',
      };
      if (data.joiningDate) binds.joiningDate = data.joiningDate.slice(0, 10);

      await executeNonQuery(
        `UPDATE EMPLOYEE
         SET EMPLOYEE_NAME = :employeeName,
             BRANCH_ID = :branchId,
             ROLE = :role,
             PHONE = :phone,
             EMAIL = :email,
             JOINING_DATE = ${joinDateSql},
             EMPLOYMENT_STATUS = :employmentStatus
         WHERE EMPLOYEE_ID = :id`,
        binds
      );
      res.json({ message: 'Employee updated successfully' });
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
      const existing = await executeQuery<any>(`SELECT BRANCH_ID FROM EMPLOYEE WHERE EMPLOYEE_ID = :id`, { id });
      if (existing.length === 0) return res.status(404).json({ error: 'Employee not found' });
      assertBranchOwnership(req, existing[0].BRANCH_ID, 'employee');

      await executeNonQuery(`DELETE FROM EMPLOYEE WHERE EMPLOYEE_ID = :id`, { id });
      res.json({ message: 'Employee deleted successfully' });
    } catch (error) { next(error); }
  }
);

export default router;
