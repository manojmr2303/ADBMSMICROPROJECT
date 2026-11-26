import { Router } from 'express';
import { z } from 'zod';
import oracledb from 'oracledb';
import { executeQuery, executeNonQuery } from '../config/database';
import {
  authenticateToken,
  authorizeRoles,
  requireHeadAdmin,
  AuthRequest,
} from '../middleware/auth';

const router = Router();

const supplierSchema = z.object({
  supplierName: z.string().trim().min(1, 'Supplier name is required').max(150),
  contactName: z.string().trim().max(100).optional().nullable(),
  phone: z.string().trim().max(20).optional().nullable(),
  email: z.string().trim().max(100).optional().nullable(),
  address: z.string().trim().max(200).optional().nullable(),
  status: z.string().trim().optional(),
});

// Suppliers are central master data - branch admins / inventory staff can view for purchase orders
router.get(
  '/',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Inventory Staff', 'Pharmacist'),
  async (req: AuthRequest, res, next) => {
    try {
      const suppliers = await executeQuery(
        `SELECT SUPPLIER_ID, SUPPLIER_NAME, CONTACT_NAME, PHONE, EMAIL, ADDRESS, STATUS, CREATED_AT
         FROM SUPPLIER ORDER BY SUPPLIER_ID`
      );
      res.json(suppliers);
    } catch (error) { next(error); }
  }
);

router.get(
  '/:id',
  authenticateToken,
  authorizeRoles('BRANCH_ADMIN', 'Branch Manager', 'Inventory Staff', 'Pharmacist'),
  async (req: AuthRequest, res, next) => {
    try {
      const id = Number(req.params.id);
      const suppliers = await executeQuery(`SELECT * FROM SUPPLIER WHERE SUPPLIER_ID = :id`, { id });
      if (suppliers.length === 0) return res.status(404).json({ error: 'Supplier not found' });
      res.json(suppliers[0]);
    } catch (error) { next(error); }
  }
);

// Only HEAD_ADMIN can create, update, or delete suppliers
router.post('/', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const data = supplierSchema.parse(req.body);
    const result = await executeNonQuery(
      `INSERT INTO SUPPLIER (SUPPLIER_NAME, CONTACT_NAME, PHONE, EMAIL, ADDRESS, STATUS)
       VALUES (:supplierName, :contactName, :phone, :email, :address, :status)
       RETURNING SUPPLIER_ID INTO :supplierId`,
      {
        supplierName: data.supplierName,
        contactName: data.contactName || null,
        phone: data.phone || null,
        email: data.email || null,
        address: data.address || null,
        status: (data.status || 'ACTIVE').toUpperCase(),
        supplierId: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT },
      }
    );
    const supplierId = (result.outBinds as any)?.supplierId?.[0];
    res.status(201).json({ message: 'Supplier created successfully', supplierId });
  } catch (error) { next(error); }
});

router.put('/:id', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = supplierSchema.parse(req.body);
    const result = await executeNonQuery(
      `UPDATE SUPPLIER
       SET SUPPLIER_NAME = :supplierName,
           CONTACT_NAME = :contactName,
           PHONE = :phone,
           EMAIL = :email,
           ADDRESS = :address,
           STATUS = :status
       WHERE SUPPLIER_ID = :id`,
      {
        id,
        supplierName: data.supplierName,
        contactName: data.contactName || null,
        phone: data.phone || null,
        email: data.email || null,
        address: data.address || null,
        status: (data.status || 'ACTIVE').toUpperCase(),
      }
    );
    if (result.rowsAffected === 0) return res.status(404).json({ error: 'Supplier not found' });
    res.json({ message: 'Supplier updated successfully' });
  } catch (error) { next(error); }
});

router.delete('/:id', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    const result = await executeNonQuery(`DELETE FROM SUPPLIER WHERE SUPPLIER_ID = :id`, { id });
    if (result.rowsAffected === 0) return res.status(404).json({ error: 'Supplier not found' });
    res.json({ message: 'Supplier deleted successfully' });
  } catch (error) { next(error); }
});

export default router;
