import { Router } from 'express';
import oracledb from 'oracledb';
import { executeQuery, executeNonQuery } from '../config/database';
import { authenticateToken, requireHeadAdmin, AuthRequest } from '../middleware/auth';

const router = Router();

// All unrestricted distributed database admin routes require HEAD_ADMIN
router.get('/sites', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const sites = await executeQuery(
      `SELECT DS.SITE_ID, DS.SITE_KEY, DS.SITE_NAME, DS.BRANCH_ID, DS.HOST_NAME,
              DS.SERVICE_NAME, DS.DISTRIBUTION_MODE, DS.ENABLED, DS.LAST_SUCCESS_AT,
              DS.CREATED_AT, B.BRANCH_NAME,
              (SELECT COUNT(*) FROM DATABASE_HEALTH_LOG DHL WHERE DHL.SITE_KEY = DS.SITE_KEY AND UPPER(DHL.STATUS) = 'ONLINE') AS ONLINE_CHECKS,
              (SELECT ROUND(AVG(DHL.RESPONSE_MS), 2) FROM DATABASE_HEALTH_LOG DHL WHERE DHL.SITE_KEY = DS.SITE_KEY) AS AVG_RESPONSE_MS
       FROM DATABASE_SITE DS
       LEFT JOIN BRANCH B ON DS.BRANCH_ID = B.BRANCH_ID
       ORDER BY DS.SITE_ID`
    );
    res.json(sites);
  } catch (error) { next(error); }
});

router.get('/fragments', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const fragments = await executeQuery(
      `SELECT FM.FRAGMENT_ID, FM.ENTITY_NAME, FM.FRAGMENT_TYPE, FM.FRAGMENT_KEY,
              FM.PREDICATE_TEXT, FM.DESCRIPTION, FM.CREATED_AT,
              FA.OBJECT_NAME, DS.SITE_KEY, DS.SITE_NAME
       FROM FRAGMENT_METADATA FM
       LEFT JOIN FRAGMENT_ALLOCATION FA ON FM.FRAGMENT_ID = FA.FRAGMENT_ID
       LEFT JOIN DATABASE_SITE DS ON FA.SITE_ID = DS.SITE_ID
       ORDER BY FM.FRAGMENT_ID, FA.ALLOCATION_ID`
    );
    res.json(fragments);
  } catch (error) { next(error); }
});

router.get('/fragment-views', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const counts = await executeQuery(
      `SELECT 'SALES_CBE' AS VIEW_NAME, (SELECT COUNT(*) FROM SALES_CBE) AS ROW_COUNT FROM DUAL UNION ALL
       SELECT 'SALES_CHN', (SELECT COUNT(*) FROM SALES_CHN) FROM DUAL UNION ALL
       SELECT 'SALES_MDU', (SELECT COUNT(*) FROM SALES_MDU) FROM DUAL UNION ALL
       SELECT 'STOCK_CBE', (SELECT COUNT(*) FROM STOCK_CBE) FROM DUAL UNION ALL
       SELECT 'STOCK_CHN', (SELECT COUNT(*) FROM STOCK_CHN) FROM DUAL UNION ALL
       SELECT 'STOCK_MDU', (SELECT COUNT(*) FROM STOCK_MDU) FROM DUAL UNION ALL
       SELECT 'STOCK_MOVEMENT_CBE', (SELECT COUNT(*) FROM STOCK_MOVEMENT_CBE) FROM DUAL UNION ALL
       SELECT 'STOCK_MOVEMENT_CHN', (SELECT COUNT(*) FROM STOCK_MOVEMENT_CHN) FROM DUAL UNION ALL
       SELECT 'STOCK_MOVEMENT_MDU', (SELECT COUNT(*) FROM STOCK_MOVEMENT_MDU) FROM DUAL`
    );
    res.json(counts);
  } catch (error) { next(error); }
});

router.get('/query-logs', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const logs = await executeQuery(
      `SELECT * FROM (
         SELECT QUERY_ID, QUERY_TYPE, SITES_ACCESSED, ROW_COUNT, DURATION_MS, STATUS, ERROR_MESSAGE, EXECUTED_AT
         FROM DISTRIBUTED_QUERY_LOG
         ORDER BY EXECUTED_AT DESC
       ) WHERE ROWNUM <= 50`
    );
    res.json(logs);
  } catch (error) { next(error); }
});

router.post('/execute-query', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const queryType = String(req.body.queryType || 'branch_sales_summary');
    const start = Date.now();
    let rows: any[] = [];
    let sitesAccessed = 'central,coimbatore,chennai,madurai';

    if (queryType === 'branch_stock_summary') {
      rows = await executeQuery(
        `SELECT B.BRANCH_CODE, B.BRANCH_NAME, COUNT(BS.STOCK_ID) AS SKU_COUNT, NVL(SUM(BS.AVAILABLE_QUANTITY), 0) AS TOTAL_UNITS
         FROM BRANCH B LEFT JOIN BRANCH_STOCK BS ON B.BRANCH_ID = BS.BRANCH_ID
         GROUP BY B.BRANCH_CODE, B.BRANCH_NAME ORDER BY B.BRANCH_CODE`
      );
      sitesAccessed = 'coimbatore,chennai,madurai';
    } else if (queryType === 'medicine_catalog') {
      rows = await executeQuery(
        `SELECT CATEGORY, COUNT(*) AS MEDICINE_COUNT, ROUND(AVG(UNIT_PRICE), 2) AS AVG_PRICE
         FROM MEDICINE GROUP BY CATEGORY ORDER BY MEDICINE_COUNT DESC`
      );
      sitesAccessed = 'central';
    } else if (queryType === 'fragment_sales_union') {
      rows = await executeQuery(
        `SELECT 'Coimbatore (SALES_CBE)' AS FRAGMENT_VIEW, COUNT(*) AS TXNS, NVL(SUM(FINAL_AMOUNT), 0) AS TOTAL_SALES FROM SALES_CBE UNION ALL
         SELECT 'Chennai (SALES_CHN)', COUNT(*), NVL(SUM(FINAL_AMOUNT), 0) FROM SALES_CHN UNION ALL
         SELECT 'Madurai (SALES_MDU)', COUNT(*), NVL(SUM(FINAL_AMOUNT), 0) FROM SALES_MDU`
      );
      sitesAccessed = 'coimbatore,chennai,madurai';
    } else {
      rows = await executeQuery(
        `SELECT B.BRANCH_CODE, B.BRANCH_NAME, COUNT(S.SALE_ID) AS SALE_COUNT, NVL(SUM(S.FINAL_AMOUNT), 0) AS TOTAL_SALES
         FROM BRANCH B LEFT JOIN SALES S ON B.BRANCH_ID = S.BRANCH_ID
         GROUP BY B.BRANCH_CODE, B.BRANCH_NAME ORDER BY B.BRANCH_CODE`
      );
    }

    const durationMs = Math.max(1, Date.now() - start);

    const logRes = await executeNonQuery(
      `INSERT INTO DISTRIBUTED_QUERY_LOG (QUERY_TYPE, SITES_ACCESSED, ROW_COUNT, DURATION_MS, STATUS, EXECUTED_AT)
       VALUES (:queryType, :sitesAccessed, :rowCount, :durationMs, 'SUCCESS', SYSTIMESTAMP)
       RETURNING QUERY_ID INTO :queryId`,
      {
        queryType,
        sitesAccessed,
        rowCount: rows.length,
        durationMs,
        queryId: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT },
      }
    );

    res.json({
      queryId: (logRes.outBinds as any)?.queryId?.[0],
      queryType,
      sitesAccessed,
      rowCount: rows.length,
      durationMs,
      status: 'SUCCESS',
      rows,
    });
  } catch (error) { next(error); }
});

export default router;
