import { Router } from 'express';
import { z } from 'zod';
import oracledb from 'oracledb';
import { executeQuery, executeTransaction, executeNonQuery } from '../config/database';
import {
  authenticateToken,
  requireHeadAdmin,
  resolveAuthorizedBranchId,
  AuthRequest,
} from '../middleware/auth';

const router = Router();

const medicineSchema = z.object({
  sku: z.string().trim().min(1, 'SKU/Code is required').max(40),
  medicineName: z.string().trim().min(1, 'Medicine name is required').max(150),
  genericName: z.string().trim().max(150).optional().nullable(),
  manufacturer: z.string().trim().max(150).optional().nullable(),
  category: z.string().trim().max(100).optional().nullable(),
  strength: z.string().trim().max(50).optional().nullable(),
  dosageForm: z.string().trim().max(50).optional().nullable(),
  unitPrice: z.coerce.number().min(0, 'Unit price must be >= 0'),
  requiresPrescription: z.union([z.boolean(), z.string()]).optional(),
  lowStockThreshold: z.coerce.number().int().min(0).optional(),
  status: z.string().trim().optional(),
});

// GET /api/medicines/cross-branch-search?q=...
// Find Medicine Across Branches — returns ONLY minimal availability info per active branch
router.get('/cross-branch-search', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      return res.json({ query: '', results: [], durationMs: 0, sitesAccessed: '' });
    }

    const start = Date.now();
    const searchBind = `%${q.toLowerCase()}%`;
    const currentBranchId = req.user?.branchId ?? null;

    const matchingMeds = await executeQuery<any>(
      `SELECT * FROM (
         SELECT MEDICINE_ID, SKU, MEDICINE_NAME, GENERIC_NAME, CATEGORY, STRENGTH, DOSAGE_FORM, UNIT_PRICE, STATUS
         FROM MEDICINE
         WHERE UPPER(STATUS) = 'ACTIVE'
           AND (LOWER(MEDICINE_NAME) LIKE :q OR LOWER(NVL(GENERIC_NAME, '')) LIKE :q OR LOWER(SKU) LIKE :q)
         ORDER BY MEDICINE_NAME
       ) WHERE ROWNUM <= 25`,
      { q: searchBind }
    );

    if (matchingMeds.length === 0) {
      const durationMs = Math.max(1, Date.now() - start);
      await executeNonQuery(
        `INSERT INTO DISTRIBUTED_QUERY_LOG (QUERY_TYPE, SITES_ACCESSED, ROW_COUNT, DURATION_MS, STATUS, EXECUTED_AT)
         VALUES ('cross_branch_medicine_search', 'central', 0, :durationMs, 'SUCCESS', SYSTIMESTAMP)`,
        { durationMs }
      ).catch(() => {});
      return res.json({
        query: q,
        results: [],
        durationMs,
        sitesAccessed: 'central',
        message: `No medicine matching "${q}" was found in the central catalog.`,
      });
    }

    const medIds = matchingMeds.map((m: any) => Number(m.MEDICINE_ID));
    const branches = await executeQuery<any>(
      `SELECT BRANCH_ID, BRANCH_CODE, BRANCH_NAME, CITY, STATE, ADDRESS, STATUS
       FROM BRANCH
       WHERE UPPER(STATUS) = 'ACTIVE'
       ORDER BY BRANCH_ID`
    );

    // Aggregate stock per (BRANCH_ID, MEDICINE_ID) without exposing sensitive operational details
    const inListPlaceholders = medIds.map((_, idx) => `:m${idx}`).join(',');
    const stockBinds: any = {};
    medIds.forEach((id, idx) => { stockBinds[`m${idx}`] = id; });

    const stockRows = await executeQuery<any>(
      `SELECT BS.BRANCH_ID, BS.MEDICINE_ID,
              NVL(SUM(BS.AVAILABLE_QUANTITY), 0) AS AVAILABLE_QUANTITY,
              MAX(BS.BATCH_NUMBER) AS SAMPLE_BATCH,
              MIN(BS.BATCH_EXPIRY_DATE) AS EARLIEST_EXPIRY
       FROM BRANCH_STOCK BS
       WHERE BS.MEDICINE_ID IN (${inListPlaceholders})
       GROUP BY BS.BRANCH_ID, BS.MEDICINE_ID`,
      stockBinds
    );

    const stockMap = new Map<string, any>();
    for (const s of stockRows) {
      stockMap.set(`${s.BRANCH_ID}-${s.MEDICINE_ID}`, s);
    }

    const results = matchingMeds.map((med: any) => {
      const availability = branches.map((br: any) => {
        const entry = stockMap.get(`${br.BRANCH_ID}-${med.MEDICINE_ID}`);
        const availableQty = entry ? Number(entry.AVAILABLE_QUANTITY || 0) : 0;
        const isCurrent = currentBranchId !== null && Number(br.BRANCH_ID) === Number(currentBranchId);
        return {
          branchId: Number(br.BRANCH_ID),
          branchCode: br.BRANCH_CODE,
          branchName: br.BRANCH_NAME,
          city: br.CITY,
          state: br.STATE,
          location: [br.CITY, br.STATE].filter(Boolean).join(', '),
          availableQuantity: availableQty,
          stockStatus: availableQty <= 0 ? 'out-of-stock' : availableQty <= 15 ? 'low-stock' : 'in-stock',
          earliestExpiry: entry?.EARLIEST_EXPIRY || null,
          isCurrentBranch: isCurrent,
        };
      });

      // Put current branch first, then sort others by highest available stock
      availability.sort((a: any, b: any) => {
        if (a.isCurrentBranch && !b.isCurrentBranch) return -1;
        if (!a.isCurrentBranch && b.isCurrentBranch) return 1;
        return b.availableQuantity - a.availableQuantity;
      });

      const currentStock = currentBranchId !== null
        ? (availability.find((a: any) => a.isCurrentBranch)?.availableQuantity ?? 0)
        : availability.reduce((s: number, a: any) => s + a.availableQuantity, 0);

      const totalNetworkStock = availability.reduce((s: number, a: any) => s + a.availableQuantity, 0);
      const otherBranchesWithStock = availability.filter((a: any) => !a.isCurrentBranch && a.availableQuantity > 0);

      return {
        medicineId: Number(med.MEDICINE_ID),
        sku: med.SKU,
        medicineName: med.MEDICINE_NAME,
        genericName: med.GENERIC_NAME,
        category: med.CATEGORY,
        strength: med.STRENGTH,
        dosageForm: med.DOSAGE_FORM,
        unitPrice: Number(med.UNIT_PRICE),
        currentBranchStock: currentStock,
        totalNetworkStock,
        availableElsewhere: otherBranchesWithStock.length > 0,
        unavailableEverywhere: totalNetworkStock === 0,
        branches: availability,
      };
    });

    const durationMs = Math.max(1, Date.now() - start);
    const siteKeys = await executeQuery<any>(
      `SELECT SITE_KEY FROM DATABASE_SITE WHERE ENABLED = 'Y' ORDER BY SITE_ID`
    );
    const sitesAccessed = siteKeys.map((s: any) => s.SITE_KEY).join(',') || 'central,coimbatore,chennai,madurai';

    await executeNonQuery(
      `INSERT INTO DISTRIBUTED_QUERY_LOG (QUERY_TYPE, SITES_ACCESSED, ROW_COUNT, DURATION_MS, STATUS, EXECUTED_AT)
       VALUES ('cross_branch_medicine_search', :sitesAccessed, :rowCount, :durationMs, 'SUCCESS', SYSTIMESTAMP)`,
      { sitesAccessed, rowCount: results.length, durationMs }
    ).catch(() => {});

    res.json({
      query: q,
      currentBranchId,
      results,
      durationMs,
      sitesAccessed,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/medicines
router.get('/', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const { search, category } = req.query;
    const authBranchId = resolveAuthorizedBranchId(req, req.query.branchId as string | undefined);

    const stockSubquery = authBranchId !== null
      ? `(SELECT NVL(SUM(BS.AVAILABLE_QUANTITY), 0) FROM BRANCH_STOCK BS WHERE BS.MEDICINE_ID = M.MEDICINE_ID AND BS.BRANCH_ID = :branchId)`
      : `(SELECT NVL(SUM(BS.AVAILABLE_QUANTITY), 0) FROM BRANCH_STOCK BS WHERE BS.MEDICINE_ID = M.MEDICINE_ID)`;

    let sql = `SELECT M.MEDICINE_ID, M.SKU, M.MEDICINE_NAME, M.GENERIC_NAME, M.MANUFACTURER,
                      M.CATEGORY, M.STRENGTH, M.DOSAGE_FORM, M.UNIT_PRICE,
                      M.REQUIRES_PRESCRIPTION, M.LOW_STOCK_THRESHOLD, M.STATUS,
                      M.VERSION_NO, M.UPDATED_AT,
                      ${stockSubquery} AS BRANCH_STOCK_QTY
               FROM MEDICINE M WHERE 1=1`;
    const binds: any = {};
    if (authBranchId !== null) {
      binds.branchId = authBranchId;
      sql += ` AND EXISTS (SELECT 1 FROM BRANCH_STOCK BSF WHERE BSF.MEDICINE_ID = M.MEDICINE_ID AND BSF.BRANCH_ID = :branchId)`;
    }

    if (search && String(search).trim()) {
      sql += ` AND (LOWER(M.MEDICINE_NAME) LIKE :search OR LOWER(NVL(M.GENERIC_NAME, '')) LIKE :search OR LOWER(M.SKU) LIKE :search)`;
      binds.search = `%${String(search).trim().toLowerCase()}%`;
    }
    if (category && String(category) !== 'all') {
      sql += ` AND M.CATEGORY = :category`;
      binds.category = String(category);
    }

    sql += ` ORDER BY M.MEDICINE_ID`;
    const medicines = await executeQuery(sql, binds);
    res.json(medicines);
  } catch (error) {
    next(error);
  }
});

// GET /api/medicines/:id
router.get('/:id', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    const medicines = await executeQuery(`SELECT * FROM MEDICINE WHERE MEDICINE_ID = :id`, { id });
    if (medicines.length === 0) return res.status(404).json({ error: 'Medicine not found' });
    res.json(medicines[0]);
  } catch (error) {
    next(error);
  }
});

// POST /api/medicines - Head Admin manages central catalog & queues replication
router.post('/', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const data = medicineSchema.parse(req.body);
    const rxFlag =
      data.requiresPrescription === true ||
      data.requiresPrescription === 'Y' ||
      data.requiresPrescription === 'true'
        ? 'Y'
        : 'N';

    const medicineId = await executeTransaction(async (conn) => {
      const result = await conn.execute(
        `INSERT INTO MEDICINE (SKU, MEDICINE_NAME, GENERIC_NAME, MANUFACTURER, CATEGORY, STRENGTH, DOSAGE_FORM, UNIT_PRICE, REQUIRES_PRESCRIPTION, LOW_STOCK_THRESHOLD, STATUS, VERSION_NO, UPDATED_AT)
         VALUES (:sku, :medicineName, :genericName, :manufacturer, :category, :strength, :dosageForm, :unitPrice, :requiresPrescription, :lowStockThreshold, :status, 1, SYSTIMESTAMP)
         RETURNING MEDICINE_ID INTO :medicineId`,
        {
          sku: data.sku,
          medicineName: data.medicineName,
          genericName: data.genericName || null,
          manufacturer: data.manufacturer || null,
          category: data.category || null,
          strength: data.strength || null,
          dosageForm: data.dosageForm || null,
          unitPrice: data.unitPrice,
          requiresPrescription: rxFlag,
          lowStockThreshold: data.lowStockThreshold ?? 10,
          status: (data.status || 'ACTIVE').toUpperCase(),
          medicineId: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT },
        },
        { autoCommit: false }
      );
      const newMedId = (result.outBinds as any)?.medicineId?.[0];

      // Enqueue central master-data replication (never overwrites branch stock)
      await conn.execute(
        `INSERT INTO REPLICATION_QUEUE (MEDICINE_ID, VERSION_NO, OPERATION, PAYLOAD, STATUS, ATTEMPTS, NEXT_ATTEMPT_AT, CREATED_AT)
         VALUES (:medicineId, 1, 'UPSERT', :payload, 'PENDING', 0, SYSTIMESTAMP, SYSTIMESTAMP)`,
        {
          medicineId: newMedId,
          payload: JSON.stringify({ sku: data.sku, medicineName: data.medicineName, unitPrice: data.unitPrice }),
        },
        { autoCommit: false }
      );

      return newMedId;
    });

    res.status(201).json({ message: 'Medicine created and queued for replication', medicineId });
  } catch (error) {
    next(error);
  }
});

// PUT /api/medicines/:id - Head Admin only
router.put('/:id', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = medicineSchema.parse(req.body);
    const rxFlag =
      data.requiresPrescription === true ||
      data.requiresPrescription === 'Y' ||
      data.requiresPrescription === 'true'
        ? 'Y'
        : 'N';

    await executeTransaction(async (conn) => {
      const result = await conn.execute(
        `UPDATE MEDICINE
         SET SKU = :sku,
             MEDICINE_NAME = :medicineName,
             GENERIC_NAME = :genericName,
             MANUFACTURER = :manufacturer,
             CATEGORY = :category,
             STRENGTH = :strength,
             DOSAGE_FORM = :dosageForm,
             UNIT_PRICE = :unitPrice,
             REQUIRES_PRESCRIPTION = :requiresPrescription,
             LOW_STOCK_THRESHOLD = :lowStockThreshold,
             STATUS = :status,
             UPDATED_AT = SYSTIMESTAMP,
             VERSION_NO = VERSION_NO + 1
         WHERE MEDICINE_ID = :id`,
        {
          id,
          sku: data.sku,
          medicineName: data.medicineName,
          genericName: data.genericName || null,
          manufacturer: data.manufacturer || null,
          category: data.category || null,
          strength: data.strength || null,
          dosageForm: data.dosageForm || null,
          unitPrice: data.unitPrice,
          requiresPrescription: rxFlag,
          lowStockThreshold: data.lowStockThreshold ?? 10,
          status: (data.status || 'ACTIVE').toUpperCase(),
        },
        { autoCommit: false }
      );

      if (result.rowsAffected === 0) {
        throw new Error('Medicine not found');
      }

      const verRes = await conn.execute(
        `SELECT VERSION_NO FROM MEDICINE WHERE MEDICINE_ID = :id`,
        { id },
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
      const versionNo = (verRes.rows?.[0] as any)?.VERSION_NO || 1;

      await conn.execute(
        `INSERT INTO REPLICATION_QUEUE (MEDICINE_ID, VERSION_NO, OPERATION, PAYLOAD, STATUS, ATTEMPTS, NEXT_ATTEMPT_AT, CREATED_AT)
         VALUES (:medicineId, :versionNo, 'UPSERT', :payload, 'PENDING', 0, SYSTIMESTAMP, SYSTIMESTAMP)`,
        {
          medicineId: id,
          versionNo,
          payload: JSON.stringify({ sku: data.sku, medicineName: data.medicineName, unitPrice: data.unitPrice }),
        },
        { autoCommit: false }
      );
    });

    res.json({ message: 'Medicine updated and queued for replication' });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/medicines/:id - Head Admin only
router.delete('/:id', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    const result = await executeNonQuery(`DELETE FROM MEDICINE WHERE MEDICINE_ID = :id`, { id });
    if (result.rowsAffected === 0) {
      return res.status(404).json({ error: 'Medicine not found' });
    }
    res.json({ message: 'Medicine deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export default router;
