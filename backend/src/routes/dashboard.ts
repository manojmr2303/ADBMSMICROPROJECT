import { Router } from 'express';
import { executeQuery } from '../config/database';
import { authenticateToken, resolveAuthorizedBranchId, AuthRequest } from '../middleware/auth';

const router = Router();

function buildSalesFilters(
  branchId: number | null,
  startDate?: string,
  endDate?: string,
  salesStatus?: string,
  medicineId?: number | null,
  alias = 'S'
) {
  let clause = ` WHERE 1=1`;
  const binds: any = {};

  if (branchId !== null) {
    clause += ` AND ${alias}.BRANCH_ID = :branchId`;
    binds.branchId = branchId;
  }
  if (salesStatus && salesStatus !== 'all') {
    clause += ` AND LOWER(${alias}.STATUS) = LOWER(:salesStatus)`;
    binds.salesStatus = salesStatus;
  }
  if (startDate && startDate.trim()) {
    clause += ` AND TRUNC(${alias}.SALE_DATE) >= TO_DATE(:startDate, 'YYYY-MM-DD')`;
    binds.startDate = startDate.slice(0, 10);
  }
  if (endDate && endDate.trim()) {
    clause += ` AND TRUNC(${alias}.SALE_DATE) <= TO_DATE(:endDate, 'YYYY-MM-DD')`;
    binds.endDate = endDate.slice(0, 10);
  }
  if (medicineId && medicineId > 0) {
    clause += ` AND EXISTS (SELECT 1 FROM SALE_DETAIL SD WHERE SD.SALE_ID = ${alias}.SALE_ID AND SD.MEDICINE_ID = :medicineId)`;
    binds.medicineId = medicineId;
  }
  return { clause, binds };
}

// GET /api/dashboard/overview - Complete Head Branch OR Individual Branch dashboard payload
router.get('/overview', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const authBranchId = resolveAuthorizedBranchId(req, req.query.branchId as string | undefined);
    const startDate = req.query.startDate as string | undefined;
    const endDate = req.query.endDate as string | undefined;
    const salesStatus = req.query.salesStatus as string | undefined;
    const paymentStatus = req.query.paymentStatus as string | undefined;
    const medicineId = req.query.medicineId ? Number(req.query.medicineId) : null;

    const sf = buildSalesFilters(authBranchId, startDate, endDate, salesStatus, medicineId, 'S');
    const brWhere = authBranchId !== null ? ` WHERE BRANCH_ID = :branchId` : '';
    const brAnd = authBranchId !== null ? ` AND BS.BRANCH_ID = :branchId` : '';
    const brBinds = authBranchId !== null ? { branchId: authBranchId } : {};

    // Stock filters
    let stockMedWhere = '';
    const stockMedBinds: any = { ...brBinds };
    if (medicineId && medicineId > 0) {
      stockMedWhere = ` AND BS.MEDICINE_ID = :medicineId`;
      stockMedBinds.medicineId = medicineId;
    }

    // Payment filters
    let payWhere = ` WHERE 1=1`;
    const payBinds: any = {};
    if (authBranchId !== null) {
      payWhere += ` AND S.BRANCH_ID = :branchId`;
      payBinds.branchId = authBranchId;
    }
    if (paymentStatus && paymentStatus !== 'all') {
      payWhere += ` AND LOWER(P.STATUS) = LOWER(:paymentStatus)`;
      payBinds.paymentStatus = paymentStatus;
    }
    if (startDate && startDate.trim()) {
      payWhere += ` AND TRUNC(P.PAYMENT_DATE) >= TO_DATE(:startDate, 'YYYY-MM-DD')`;
      payBinds.startDate = startDate.slice(0, 10);
    }
    if (endDate && endDate.trim()) {
      payWhere += ` AND TRUNC(P.PAYMENT_DATE) <= TO_DATE(:endDate, 'YYYY-MM-DD')`;
      payBinds.endDate = endDate.slice(0, 10);
    }

    const transferWhere = authBranchId !== null
      ? ` WHERE (ST.FROM_BRANCH_ID = :branchId OR ST.TO_BRANCH_ID = :branchId)`
      : ` WHERE 1=1`;

    const [
      branchCountRows,
      medCountRows,
      custCountRows,
      salesTotalRows,
      salesTodayRows,
      stockTotalsRows,
      pendingReplRows,
      healthStatsRows,
      salesTrend,
      branchComparison,
      lowStockList,
      outOfStockList,
      customerSummary,
      paymentSummary,
      recentSales,
      recentMovements,
      recentTransfers,
      transferCounts,
    ] = await Promise.all([
      executeQuery<any>(`SELECT COUNT(*) AS CNT FROM BRANCH${brWhere}`, brBinds),
      executeQuery<any>(`SELECT COUNT(*) AS CNT FROM MEDICINE WHERE UPPER(STATUS) = 'ACTIVE'`),
      executeQuery<any>(`SELECT COUNT(*) AS CNT FROM CUSTOMER${brWhere}`, brBinds),
      executeQuery<any>(`SELECT COUNT(*) AS CNT, NVL(SUM(S.FINAL_AMOUNT), 0) AS TOTAL FROM SALES S${sf.clause}`, sf.binds),
      executeQuery<any>(
        `SELECT NVL(SUM(S.FINAL_AMOUNT), 0) AS TOTAL FROM SALES S WHERE TRUNC(S.SALE_DATE) = TRUNC(SYSDATE)${authBranchId !== null ? ' AND S.BRANCH_ID = :branchId' : ''}`,
        brBinds
      ),
      executeQuery<any>(
        `SELECT NVL(SUM(BS.AVAILABLE_QUANTITY), 0) AS TOTAL_UNITS,
                SUM(CASE WHEN BS.AVAILABLE_QUANTITY > 0 AND BS.AVAILABLE_QUANTITY <= NVL(BS.REORDER_LEVEL, 10) THEN 1 ELSE 0 END) AS LOW_CNT,
                SUM(CASE WHEN BS.AVAILABLE_QUANTITY <= 0 THEN 1 ELSE 0 END) AS OUT_CNT
         FROM BRANCH_STOCK BS WHERE 1=1${brAnd}${stockMedWhere}`,
        stockMedBinds
      ),
      executeQuery<any>(`SELECT COUNT(*) AS CNT FROM REPLICATION_QUEUE WHERE UPPER(STATUS) = 'PENDING'`),
      executeQuery<any>(
        `SELECT COUNT(*) AS TOTAL, SUM(CASE WHEN UPPER(STATUS) = 'ONLINE' THEN 1 ELSE 0 END) AS ONLINE_CNT FROM DATABASE_HEALTH_LOG`
      ),
      executeQuery<any>(
        `SELECT TO_CHAR(TRUNC(S.SALE_DATE), 'YYYY-MM-DD') AS DAY, NVL(SUM(S.FINAL_AMOUNT), 0) AS SALES, COUNT(*) AS TXN_COUNT
         FROM SALES S${sf.clause}
         GROUP BY TRUNC(S.SALE_DATE)
         ORDER BY TRUNC(S.SALE_DATE)`,
        sf.binds
      ),
      executeQuery<any>(
        `SELECT B.BRANCH_ID, B.BRANCH_CODE, B.BRANCH_NAME, B.CITY,
                NVL((SELECT SUM(S.FINAL_AMOUNT) FROM SALES S WHERE S.BRANCH_ID = B.BRANCH_ID), 0) AS SALES,
                NVL((SELECT COUNT(*) FROM SALES S WHERE S.BRANCH_ID = B.BRANCH_ID), 0) AS SALE_COUNT,
                NVL((SELECT SUM(BS.AVAILABLE_QUANTITY) FROM BRANCH_STOCK BS WHERE BS.BRANCH_ID = B.BRANCH_ID), 0) AS STOCK_QTY,
                NVL((SELECT COUNT(*) FROM BRANCH_STOCK BS WHERE BS.BRANCH_ID = B.BRANCH_ID AND BS.AVAILABLE_QUANTITY > 0 AND BS.AVAILABLE_QUANTITY <= NVL(BS.REORDER_LEVEL, 10)), 0) AS LOW_STOCK_COUNT,
                NVL((SELECT COUNT(*) FROM BRANCH_STOCK BS WHERE BS.BRANCH_ID = B.BRANCH_ID AND BS.AVAILABLE_QUANTITY <= 0), 0) AS OUT_OF_STOCK_COUNT,
                NVL((SELECT COUNT(*) FROM CUSTOMER C WHERE C.BRANCH_ID = B.BRANCH_ID), 0) AS CUSTOMER_COUNT
         FROM BRANCH B${authBranchId !== null ? ' WHERE B.BRANCH_ID = :branchId' : ''}
         ORDER BY B.BRANCH_ID`,
        brBinds
      ),
      executeQuery<any>(
        `SELECT * FROM (
           SELECT BS.STOCK_ID, BS.BRANCH_ID, B.BRANCH_NAME, BS.MEDICINE_ID, M.MEDICINE_NAME, M.SKU,
                  BS.AVAILABLE_QUANTITY, BS.REORDER_LEVEL, BS.BATCH_NUMBER
           FROM BRANCH_STOCK BS
           JOIN BRANCH B ON BS.BRANCH_ID = B.BRANCH_ID
           JOIN MEDICINE M ON BS.MEDICINE_ID = M.MEDICINE_ID
           WHERE BS.AVAILABLE_QUANTITY > 0 AND BS.AVAILABLE_QUANTITY <= NVL(BS.REORDER_LEVEL, 10)${brAnd}${stockMedWhere}
           ORDER BY BS.AVAILABLE_QUANTITY ASC
         ) WHERE ROWNUM <= 20`,
        stockMedBinds
      ),
      executeQuery<any>(
        `SELECT * FROM (
           SELECT BS.STOCK_ID, BS.BRANCH_ID, B.BRANCH_NAME, BS.MEDICINE_ID, M.MEDICINE_NAME, M.SKU,
                  BS.AVAILABLE_QUANTITY, BS.REORDER_LEVEL, BS.BATCH_NUMBER
           FROM BRANCH_STOCK BS
           JOIN BRANCH B ON BS.BRANCH_ID = B.BRANCH_ID
           JOIN MEDICINE M ON BS.MEDICINE_ID = M.MEDICINE_ID
           WHERE BS.AVAILABLE_QUANTITY <= 0${brAnd}${stockMedWhere}
           ORDER BY B.BRANCH_ID, M.MEDICINE_NAME
         ) WHERE ROWNUM <= 20`,
        stockMedBinds
      ),
      executeQuery<any>(
        `SELECT * FROM (
           SELECT C.CUSTOMER_ID, C.FULL_NAME, C.BRANCH_ID, B.BRANCH_NAME,
                  COUNT(S.SALE_ID) AS PURCHASE_COUNT,
                  NVL(SUM(S.FINAL_AMOUNT), 0) AS TOTAL_SPENT,
                  MAX(S.SALE_DATE) AS LAST_PURCHASE
           FROM CUSTOMER C
           LEFT JOIN BRANCH B ON C.BRANCH_ID = B.BRANCH_ID
           LEFT JOIN SALES S ON C.CUSTOMER_ID = S.CUSTOMER_ID
           ${authBranchId !== null ? 'WHERE C.BRANCH_ID = :branchId' : ''}
           GROUP BY C.CUSTOMER_ID, C.FULL_NAME, C.BRANCH_ID, B.BRANCH_NAME
           ORDER BY TOTAL_SPENT DESC, PURCHASE_COUNT DESC
         ) WHERE ROWNUM <= 15`,
        brBinds
      ),
      executeQuery<any>(
        `SELECT LOWER(P.STATUS) AS STATUS, LOWER(P.PAYMENT_METHOD) AS PAYMENT_METHOD,
                COUNT(*) AS TXN_COUNT, NVL(SUM(P.AMOUNT), 0) AS TOTAL_AMOUNT
         FROM PAYMENT P
         JOIN SALES S ON P.SALE_ID = S.SALE_ID${payWhere}
         GROUP BY LOWER(P.STATUS), LOWER(P.PAYMENT_METHOD)
         ORDER BY TOTAL_AMOUNT DESC`,
        payBinds
      ),
      executeQuery<any>(
        `SELECT * FROM (
           SELECT S.SALE_ID, S.BRANCH_ID, B.BRANCH_NAME, C.FULL_NAME AS CUSTOMER_NAME,
                  S.SALE_DATE, S.FINAL_AMOUNT, S.STATUS
           FROM SALES S
           LEFT JOIN BRANCH B ON S.BRANCH_ID = B.BRANCH_ID
           LEFT JOIN CUSTOMER C ON S.CUSTOMER_ID = C.CUSTOMER_ID${sf.clause}
           ORDER BY S.SALE_DATE DESC, S.SALE_ID DESC
         ) WHERE ROWNUM <= 10`,
        sf.binds
      ),
      executeQuery<any>(
        `SELECT * FROM (
           SELECT SM.MOVEMENT_ID, SM.BRANCH_ID, B.BRANCH_NAME, M.MEDICINE_NAME, SM.MOVEMENT_TYPE,
                  SM.QUANTITY, SM.REFERENCE_TYPE, SM.MOVEMENT_DATE, SM.NOTES
           FROM STOCK_MOVEMENT SM
           JOIN BRANCH B ON SM.BRANCH_ID = B.BRANCH_ID
           JOIN MEDICINE M ON SM.MEDICINE_ID = M.MEDICINE_ID
           ${authBranchId !== null ? 'WHERE SM.BRANCH_ID = :branchId' : ''}
           ORDER BY SM.MOVEMENT_DATE DESC, SM.MOVEMENT_ID DESC
         ) WHERE ROWNUM <= 10`,
        brBinds
      ),
      executeQuery<any>(
        `SELECT * FROM (
           SELECT ST.TRANSFER_ID, ST.TRANSFER_CODE, ST.FROM_BRANCH_ID, FB.BRANCH_NAME AS FROM_BRANCH_NAME,
                  ST.TO_BRANCH_ID, TB.BRANCH_NAME AS TO_BRANCH_NAME, M.MEDICINE_NAME,
                  ST.QUANTITY, ST.STATUS, ST.REQUESTED_AT
           FROM STOCK_TRANSFER ST
           JOIN BRANCH FB ON ST.FROM_BRANCH_ID = FB.BRANCH_ID
           JOIN BRANCH TB ON ST.TO_BRANCH_ID = TB.BRANCH_ID
           JOIN MEDICINE M ON ST.MEDICINE_ID = M.MEDICINE_ID${transferWhere}
           ORDER BY ST.REQUESTED_AT DESC
         ) WHERE ROWNUM <= 10`,
        brBinds
      ),
      executeQuery<any>(
        `SELECT ST.STATUS, COUNT(*) AS CNT FROM STOCK_TRANSFER ST${transferWhere} GROUP BY ST.STATUS`,
        brBinds
      ),
    ]);

    const totalChecks = Number(healthStatsRows[0]?.TOTAL || 0);
    const onlineChecks = Number(healthStatsRows[0]?.ONLINE_CNT || 0);
    const availability = totalChecks > 0 ? Number(((onlineChecks / totalChecks) * 100).toFixed(1)) : 100;

    const pendingTransfers = transferCounts
      .filter((r: any) => ['PENDING', 'APPROVED', 'DISPATCHED'].includes(r.STATUS))
      .reduce((sum: number, r: any) => sum + Number(r.CNT || 0), 0);

    res.json({
      scope: req.user!.isHeadAdmin ? 'HEAD_ADMIN' : 'BRANCH',
      branchId: authBranchId,
      summary: {
        totalBranches: Number(branchCountRows[0]?.CNT || 0),
        totalMedicines: Number(medCountRows[0]?.CNT || 0),
        totalCustomers: Number(custCountRows[0]?.CNT || 0),
        totalSalesCount: Number(salesTotalRows[0]?.CNT || 0),
        salesToday: Number(salesTodayRows[0]?.TOTAL || 0),
        totalRevenue: Number(salesTotalRows[0]?.TOTAL || 0),
        revenueMonth: Number(salesTotalRows[0]?.TOTAL || 0),
        totalStockUnits: Number(stockTotalsRows[0]?.TOTAL_UNITS || 0),
        lowStockItems: Number(stockTotalsRows[0]?.LOW_CNT || 0),
        outOfStockItems: Number(stockTotalsRows[0]?.OUT_CNT || 0),
        pendingTransfers,
        pendingReplication: req.user!.isHeadAdmin ? Number(pendingReplRows[0]?.CNT || 0) : 0,
        databaseAvailability: availability,
      },
      salesTrend,
      branchComparison,
      lowStockMedicines: lowStockList,
      outOfStockMedicines: outOfStockList,
      customerPurchaseSummary: customerSummary,
      paymentSummary,
      recentSales,
      recentStockMovements: recentMovements,
      recentTransfers,
      transferStatusCounts: transferCounts,
    });
  } catch (error) { next(error); }
});

// Keep legacy endpoints scoped for compatibility
router.get('/summary', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const authBranchId = resolveAuthorizedBranchId(req, req.query.branchId as string | undefined);
    const brWhere = authBranchId !== null ? ` WHERE BRANCH_ID = :branchId` : '';
    const brBinds = authBranchId !== null ? { branchId: authBranchId } : {};

    const [
      totalBranches,
      totalMedicines,
      totalCustomers,
      lowStockItems,
      pendingReplication,
      salesToday,
      revenueMonth,
      healthStats,
    ] = await Promise.all([
      executeQuery(`SELECT COUNT(*) AS COUNT FROM BRANCH${brWhere}`, brBinds),
      executeQuery(
        `SELECT COUNT(*) AS COUNT FROM MEDICINE M WHERE UPPER(M.STATUS) = 'ACTIVE'${authBranchId !== null ? ' AND EXISTS (SELECT 1 FROM BRANCH_STOCK BSF WHERE BSF.MEDICINE_ID = M.MEDICINE_ID AND BSF.BRANCH_ID = :branchId)' : ''}`,
        brBinds
      ),
      executeQuery(`SELECT COUNT(*) AS COUNT FROM CUSTOMER${brWhere}`, brBinds),
      executeQuery(
        `SELECT COUNT(*) AS COUNT FROM BRANCH_STOCK WHERE AVAILABLE_QUANTITY <= NVL(REORDER_LEVEL, 10)${authBranchId !== null ? ' AND BRANCH_ID = :branchId' : ''}`,
        brBinds
      ),
      executeQuery(`SELECT COUNT(*) AS COUNT FROM REPLICATION_QUEUE WHERE UPPER(STATUS) = 'PENDING'`),
      executeQuery(
        `SELECT NVL(SUM(FINAL_AMOUNT), 0) AS TOTAL FROM SALES WHERE TRUNC(SALE_DATE) = TRUNC(SYSDATE)${authBranchId !== null ? ' AND BRANCH_ID = :branchId' : ''}`,
        brBinds
      ),
      executeQuery(`SELECT NVL(SUM(FINAL_AMOUNT), 0) AS TOTAL FROM SALES${brWhere}`, brBinds),
      executeQuery(`SELECT COUNT(*) AS TOTAL, SUM(CASE WHEN UPPER(STATUS) = 'ONLINE' THEN 1 ELSE 0 END) AS ONLINE_CNT FROM DATABASE_HEALTH_LOG`),
    ]);

    const totalChecks = Number(healthStats[0]?.TOTAL || 0);
    const onlineChecks = Number(healthStats[0]?.ONLINE_CNT || 0);
    const availability = totalChecks > 0 ? Number(((onlineChecks / totalChecks) * 100).toFixed(1)) : 100;

    res.json({
      totalBranches: Number(totalBranches[0]?.COUNT || 0),
      totalMedicines: Number(totalMedicines[0]?.COUNT || 0),
      totalCustomers: Number(totalCustomers[0]?.COUNT || 0),
      salesToday: Number(salesToday[0]?.TOTAL || 0),
      revenueMonth: Number(revenueMonth[0]?.TOTAL || 0),
      lowStockItems: Number(lowStockItems[0]?.COUNT || 0),
      pendingReplication: req.user!.isHeadAdmin ? Number(pendingReplication[0]?.COUNT || 0) : 0,
      databaseAvailability: availability,
    });
  } catch (error) { next(error); }
});

router.get('/sales-trend', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const authBranchId = resolveAuthorizedBranchId(req, req.query.branchId as string | undefined);
    const brWhere = authBranchId !== null ? ` WHERE BRANCH_ID = :branchId` : '';
    const brBinds = authBranchId !== null ? { branchId: authBranchId } : {};

    const salesTrend = await executeQuery(
      `SELECT TO_CHAR(TRUNC(SALE_DATE), 'YYYY-MM-DD') AS DAY, NVL(SUM(FINAL_AMOUNT), 0) AS SALES
       FROM SALES${brWhere}
       GROUP BY TRUNC(SALE_DATE)
       ORDER BY TRUNC(SALE_DATE)`,
      brBinds
    );
    res.json(salesTrend);
  } catch (error) { next(error); }
});

router.get('/branch-comparison', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const authBranchId = resolveAuthorizedBranchId(req, req.query.branchId as string | undefined);
    const brWhere = authBranchId !== null ? ` WHERE B.BRANCH_ID = :branchId` : '';
    const brBinds = authBranchId !== null ? { branchId: authBranchId } : {};

    const branchSales = await executeQuery(
      `SELECT B.BRANCH_NAME, NVL(SUM(S.FINAL_AMOUNT), 0) AS SALES,
              NVL((SELECT SUM(BS.AVAILABLE_QUANTITY) FROM BRANCH_STOCK BS WHERE BS.BRANCH_ID = B.BRANCH_ID), 0) AS STOCK_QTY
       FROM BRANCH B
       LEFT JOIN SALES S ON B.BRANCH_ID = S.BRANCH_ID${brWhere}
       GROUP BY B.BRANCH_ID, B.BRANCH_NAME
       ORDER BY B.BRANCH_ID`,
      brBinds
    );
    res.json(branchSales);
  } catch (error) { next(error); }
});

// GET /api/dashboard/reports?type=... - Real Oracle reports scoped by branch / Head Admin filter
router.get('/reports', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const authBranchId = resolveAuthorizedBranchId(req, req.query.branchId as string | undefined);
    const reportType = String(req.query.type || 'sales_summary');
    const brBinds: any = authBranchId !== null ? { branchId: authBranchId } : {};
    const brAnd = (alias: string) => (authBranchId !== null ? ` AND ${alias}.BRANCH_ID = :branchId` : '');

    let rows: any[] = [];
    if (reportType === 'inventory_status') {
      rows = await executeQuery(
        `SELECT B.BRANCH_NAME, M.SKU, M.MEDICINE_NAME, BS.AVAILABLE_QUANTITY, BS.REORDER_LEVEL, BS.BATCH_NUMBER, BS.STOCK_STATUS
         FROM BRANCH_STOCK BS
         JOIN BRANCH B ON BS.BRANCH_ID = B.BRANCH_ID
         JOIN MEDICINE M ON BS.MEDICINE_ID = M.MEDICINE_ID
         WHERE 1=1${brAnd('BS')}
         ORDER BY B.BRANCH_NAME, M.MEDICINE_NAME`,
        brBinds
      );
    } else if (reportType === 'low_stock') {
      rows = await executeQuery(
        `SELECT B.BRANCH_NAME, M.SKU, M.MEDICINE_NAME, BS.AVAILABLE_QUANTITY, BS.REORDER_LEVEL, BS.STOCK_STATUS
         FROM BRANCH_STOCK BS
         JOIN BRANCH B ON BS.BRANCH_ID = B.BRANCH_ID
         JOIN MEDICINE M ON BS.MEDICINE_ID = M.MEDICINE_ID
         WHERE BS.AVAILABLE_QUANTITY <= NVL(BS.REORDER_LEVEL, 10)${brAnd('BS')}
         ORDER BY BS.AVAILABLE_QUANTITY ASC`,
        brBinds
      );
    } else if (reportType === 'stock_movements') {
      rows = await executeQuery(
        `SELECT SM.MOVEMENT_ID, B.BRANCH_NAME, M.MEDICINE_NAME, SM.MOVEMENT_TYPE, SM.QUANTITY,
                SM.REFERENCE_TYPE, SM.BATCH_NUMBER, SM.MOVEMENT_DATE, SM.NOTES
         FROM STOCK_MOVEMENT SM
         JOIN BRANCH B ON SM.BRANCH_ID = B.BRANCH_ID
         JOIN MEDICINE M ON SM.MEDICINE_ID = M.MEDICINE_ID
         WHERE 1=1${brAnd('SM')}
         ORDER BY SM.MOVEMENT_DATE DESC, SM.MOVEMENT_ID DESC`,
        brBinds
      );
    } else if (reportType === 'payment_summary') {
      rows = await executeQuery(
        `SELECT B.BRANCH_NAME, P.PAYMENT_ID, P.SALE_ID, P.PAYMENT_METHOD, P.AMOUNT, P.STATUS, P.TRANSACTION_REFERENCE, P.PAYMENT_DATE
         FROM PAYMENT P
         JOIN SALES S ON P.SALE_ID = S.SALE_ID
         JOIN BRANCH B ON S.BRANCH_ID = B.BRANCH_ID
         WHERE 1=1${brAnd('S')}
         ORDER BY P.PAYMENT_DATE DESC`,
        brBinds
      );
    } else if (reportType === 'customer_purchases') {
      rows = await executeQuery(
        `SELECT B.BRANCH_NAME, C.FULL_NAME, C.PHONE, COUNT(S.SALE_ID) AS ORDERS, NVL(SUM(S.FINAL_AMOUNT), 0) AS TOTAL_SPENT
         FROM CUSTOMER C
         LEFT JOIN BRANCH B ON C.BRANCH_ID = B.BRANCH_ID
         LEFT JOIN SALES S ON C.CUSTOMER_ID = S.CUSTOMER_ID
         WHERE 1=1${brAnd('C')}
         GROUP BY B.BRANCH_NAME, C.FULL_NAME, C.PHONE
         ORDER BY TOTAL_SPENT DESC`,
        brBinds
      );
    } else if (reportType === 'transfer_history') {
      const trFilter = authBranchId !== null ? ` AND (ST.FROM_BRANCH_ID = :branchId OR ST.TO_BRANCH_ID = :branchId)` : '';
      rows = await executeQuery(
        `SELECT ST.TRANSFER_CODE, FB.BRANCH_NAME AS FROM_BRANCH, TB.BRANCH_NAME AS TO_BRANCH,
                M.MEDICINE_NAME, ST.QUANTITY, ST.STATUS, ST.REQUESTED_AT, ST.RECEIVED_AT
         FROM STOCK_TRANSFER ST
         JOIN BRANCH FB ON ST.FROM_BRANCH_ID = FB.BRANCH_ID
         JOIN BRANCH TB ON ST.TO_BRANCH_ID = TB.BRANCH_ID
         JOIN MEDICINE M ON ST.MEDICINE_ID = M.MEDICINE_ID
         WHERE 1=1${trFilter}
         ORDER BY ST.REQUESTED_AT DESC`,
        brBinds
      );
    } else if (reportType === 'sales_monthly') {
      rows = await executeQuery(
        `SELECT TO_CHAR(S.SALE_DATE, 'YYYY-MM') AS MONTH,
                COUNT(S.SALE_ID) AS SALES_COUNT,
                NVL(SUM(S.TOTAL_AMOUNT), 0) AS TOTAL_AMOUNT,
                NVL(SUM(S.DISCOUNT), 0) AS DISCOUNT,
                NVL(SUM(S.TAX), 0) AS TAX,
                NVL(SUM(S.FINAL_AMOUNT), 0) AS FINAL_AMOUNT
         FROM SALES S
         WHERE 1=1${brAnd('S')}
         GROUP BY TO_CHAR(S.SALE_DATE, 'YYYY-MM')
         ORDER BY MONTH DESC`,
        brBinds
      );
    } else if (reportType === 'branch_sales' || reportType === 'revenue_summary') {
      rows = await executeQuery(
        `SELECT B.BRANCH_NAME,
                COUNT(S.SALE_ID) AS SALES_COUNT,
                NVL(SUM(S.TOTAL_AMOUNT), 0) AS TOTAL_AMOUNT,
                NVL(SUM(S.DISCOUNT), 0) AS DISCOUNT,
                NVL(SUM(S.TAX), 0) AS TAX,
                NVL(SUM(S.FINAL_AMOUNT), 0) AS FINAL_AMOUNT
         FROM BRANCH B
         LEFT JOIN SALES S ON S.BRANCH_ID = B.BRANCH_ID
         WHERE 1=1${authBranchId !== null ? ' AND B.BRANCH_ID = :branchId' : ''}
         GROUP BY B.BRANCH_NAME
         ORDER BY FINAL_AMOUNT DESC`,
        brBinds
      );
    } else if (reportType === 'top_medicines') {
      rows = await executeQuery(
        `SELECT * FROM (
           SELECT B.BRANCH_NAME, M.SKU, M.MEDICINE_NAME,
                  SUM(SD.QUANTITY) AS TOTAL_QUANTITY,
                  NVL(SUM(SD.SUBTOTAL), 0) AS TOTAL_REVENUE
           FROM SALE_DETAIL SD
           JOIN SALES S ON SD.SALE_ID = S.SALE_ID
           JOIN BRANCH B ON S.BRANCH_ID = B.BRANCH_ID
           JOIN MEDICINE M ON SD.MEDICINE_ID = M.MEDICINE_ID
           WHERE 1=1${brAnd('S')}
           GROUP BY B.BRANCH_NAME, M.SKU, M.MEDICINE_NAME
           ORDER BY TOTAL_QUANTITY DESC
         ) WHERE ROWNUM <= 20`,
        brBinds
      );
    } else if (reportType === 'expiry') {
      rows = await executeQuery(
        `SELECT B.BRANCH_NAME, M.SKU, M.MEDICINE_NAME, BS.BATCH_NUMBER,
                BS.BATCH_EXPIRY_DATE, BS.AVAILABLE_QUANTITY,
                CASE WHEN BS.BATCH_EXPIRY_DATE < SYSDATE THEN 'EXPIRED'
                     WHEN BS.BATCH_EXPIRY_DATE <= SYSDATE + 30 THEN 'CRITICAL'
                     WHEN BS.BATCH_EXPIRY_DATE <= SYSDATE + 90 THEN 'WARNING'
                     ELSE 'OK' END AS EXPIRY_STATUS
         FROM BRANCH_STOCK BS
         JOIN BRANCH B ON BS.BRANCH_ID = B.BRANCH_ID
         JOIN MEDICINE M ON BS.MEDICINE_ID = M.MEDICINE_ID
         WHERE BS.BATCH_EXPIRY_DATE IS NOT NULL
           AND BS.BATCH_EXPIRY_DATE <= SYSDATE + 90
           AND BS.AVAILABLE_QUANTITY > 0${brAnd('BS')}
         ORDER BY BS.BATCH_EXPIRY_DATE ASC`,
        brBinds
      );
    } else if (reportType === 'purchase_history') {
      rows = await executeQuery(
        `SELECT B.BRANCH_NAME, P.PURCHASE_ID, S.SUPPLIER_NAME, P.PURCHASE_DATE,
                P.EXPECTED_DELIVERY_DATE, P.TOTAL_AMOUNT, P.STATUS
         FROM PURCHASE P
         JOIN BRANCH B ON P.BRANCH_ID = B.BRANCH_ID
         JOIN SUPPLIER S ON P.SUPPLIER_ID = S.SUPPLIER_ID
         WHERE 1=1${brAnd('P')}
         ORDER BY P.PURCHASE_DATE DESC, P.PURCHASE_ID DESC`,
        brBinds
      );
    } else if (reportType === 'supplier_performance') {
      rows = await executeQuery(
        `SELECT S.SUPPLIER_NAME,
                COUNT(P.PURCHASE_ID) AS PURCHASES,
                NVL(SUM(P.TOTAL_AMOUNT), 0) AS TOTAL_AMOUNT,
                SUM(CASE WHEN P.STATUS = 'received' THEN 1 ELSE 0 END) AS RECEIVED,
                SUM(CASE WHEN LOWER(P.STATUS) <> 'received' THEN 1 ELSE 0 END) AS PENDING
         FROM SUPPLIER S
         LEFT JOIN PURCHASE P ON P.SUPPLIER_ID = S.SUPPLIER_ID
         WHERE 1=1${authBranchId !== null ? ' AND P.BRANCH_ID = :branchId' : ''}
         GROUP BY S.SUPPLIER_NAME
         ORDER BY TOTAL_AMOUNT DESC`,
        brBinds
      );
    } else if (reportType === 'pending_orders') {
      rows = await executeQuery(
        `SELECT B.BRANCH_NAME, P.PURCHASE_ID, S.SUPPLIER_NAME, P.PURCHASE_DATE,
                P.EXPECTED_DELIVERY_DATE, P.TOTAL_AMOUNT, P.STATUS
         FROM PURCHASE P
         JOIN BRANCH B ON P.BRANCH_ID = B.BRANCH_ID
         JOIN SUPPLIER S ON P.SUPPLIER_ID = S.SUPPLIER_ID
         WHERE LOWER(P.STATUS) <> 'received'${brAnd('P')}
         ORDER BY P.EXPECTED_DELIVERY_DATE ASC`,
        brBinds
      );
    } else if (reportType === 'tax_summary') {
      rows = await executeQuery(
        `SELECT B.BRANCH_NAME,
                COUNT(S.SALE_ID) AS SALES_COUNT,
                NVL(SUM(S.TOTAL_AMOUNT), 0) AS TOTAL_AMOUNT,
                NVL(SUM(S.DISCOUNT), 0) AS DISCOUNT,
                NVL(SUM(S.TAX), 0) AS TAX_COLLECTED,
                NVL(SUM(S.FINAL_AMOUNT), 0) AS FINAL_AMOUNT
         FROM BRANCH B
         LEFT JOIN SALES S ON S.BRANCH_ID = B.BRANCH_ID
         WHERE 1=1${authBranchId !== null ? ' AND B.BRANCH_ID = :branchId' : ''}
         GROUP BY B.BRANCH_NAME
         ORDER BY TAX_COLLECTED DESC`,
        brBinds
      );
    } else {
      rows = await executeQuery(
        `SELECT S.SALE_ID, B.BRANCH_NAME, NVL(C.FULL_NAME, 'Walk-in') AS CUSTOMER,
                S.SALE_DATE, S.TOTAL_AMOUNT, S.DISCOUNT, S.TAX, S.FINAL_AMOUNT, S.STATUS
         FROM SALES S
         JOIN BRANCH B ON S.BRANCH_ID = B.BRANCH_ID
         LEFT JOIN CUSTOMER C ON S.CUSTOMER_ID = C.CUSTOMER_ID
         WHERE 1=1${brAnd('S')}
         ORDER BY S.SALE_DATE DESC, S.SALE_ID DESC`,
        brBinds
      );
    }

    res.json({ reportType, branchId: authBranchId, rows });
  } catch (error) { next(error); }
});

// GET /api/dashboard/summary - aggregated counts for head or branch
router.get('/summary', authenticateToken, async (req: AuthRequest, res, next) => {
  try {
    const authBranchId = resolveAuthorizedBranchId(req, req.query.branchId as string | undefined);
    const [branchCountRows, medCountRows, custCountRows, salesTodayRows, revenueMonthRows, lowStockRows] = await Promise.all([
      // total branches (or specific branch)
      executeQuery<any>(`SELECT COUNT(*) AS CNT FROM BRANCH${authBranchId !== null ? ' WHERE BRANCH_ID = :branchId' : ''}`,
        authBranchId !== null ? { branchId: authBranchId } : {}),
      // total medicines (branch-filtered: only medicines stocked at that branch)
      executeQuery<any>(
        `SELECT COUNT(*) AS CNT FROM MEDICINE M WHERE UPPER(M.STATUS) = 'ACTIVE'${authBranchId !== null ? ' AND EXISTS (SELECT 1 FROM BRANCH_STOCK BSF WHERE BSF.MEDICINE_ID = M.MEDICINE_ID AND BSF.BRANCH_ID = :branchId)' : ''}`,
        authBranchId !== null ? { branchId: authBranchId } : {}),
      // total customers (or specific branch)
      executeQuery<any>(`SELECT COUNT(*) AS CNT FROM CUSTOMER${authBranchId !== null ? ' WHERE BRANCH_ID = :branchId' : ''}`,
        authBranchId !== null ? { branchId: authBranchId } : {}),
      // sales today
      executeQuery<any>(`SELECT NVL(SUM(FINAL_AMOUNT),0) AS TOTAL FROM SALES WHERE TRUNC(SALE_DATE) = TRUNC(SYSDATE)${authBranchId !== null ? ' AND BRANCH_ID = :branchId' : ''}`,
        authBranchId !== null ? { branchId: authBranchId } : {}),
      // revenue this month
      executeQuery<any>(`SELECT NVL(SUM(FINAL_AMOUNT),0) AS TOTAL FROM SALES WHERE EXTRACT(YEAR FROM SALE_DATE) = EXTRACT(YEAR FROM SYSDATE) AND EXTRACT(MONTH FROM SALE_DATE) = EXTRACT(MONTH FROM SYSDATE)${authBranchId !== null ? ' AND BRANCH_ID = :branchId' : ''}`,
        authBranchId !== null ? { branchId: authBranchId } : {}),
      // low stock items count
      executeQuery<any>(`SELECT COUNT(*) AS CNT FROM BRANCH_STOCK WHERE AVAILABLE_QUANTITY <= NVL(REORDER_LEVEL,10)${authBranchId !== null ? ' AND BRANCH_ID = :branchId' : ''}`,
        authBranchId !== null ? { branchId: authBranchId } : {}),
    ]);
    const summary = {
      totalBranches: Number(branchCountRows[0]?.CNT || 0),
      totalMedicines: Number(medCountRows[0]?.CNT || 0),
      totalCustomers: Number(custCountRows[0]?.CNT || 0),
      salesToday: Number(salesTodayRows[0]?.TOTAL || 0),
      revenueMonth: Number(revenueMonthRows[0]?.TOTAL || 0),
      lowStockItems: Number(lowStockRows[0]?.CNT || 0),
      pendingReplication: 0,
      databaseAvailability: 100,
    };
    res.json(summary);
  } catch (error) {
    next(error);
  }
});

export default router;
