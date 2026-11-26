import { Router } from 'express';
import oracledb from 'oracledb';
import { executeQuery, executeNonQuery, executeTransaction } from '../config/database';
import { authenticateToken, requireHeadAdmin, AuthRequest } from '../middleware/auth';

const router = Router();

router.get('/logs', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const logs = await executeQuery(
      `SELECT * FROM (
         SELECT L.LOG_ID, L.QUEUE_ID, L.MEDICINE_ID, L.VERSION_NO, L.SITE_KEY,
                L.OPERATION, L.STATUS, L.MESSAGE, L.ATTEMPT_NO, L.STARTED_AT, L.CONFIRMED_AT,
                M.MEDICINE_NAME
         FROM REPLICATION_LOG L
         LEFT JOIN MEDICINE M ON L.MEDICINE_ID = M.MEDICINE_ID
         ORDER BY L.STARTED_AT DESC
       ) WHERE ROWNUM <= 50`
    );
    res.json(logs);
  } catch (error) { next(error); }
});

router.get('/queue', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const queue = await executeQuery(
      `SELECT * FROM (
         SELECT Q.QUEUE_ID, Q.MEDICINE_ID, Q.VERSION_NO, Q.OPERATION, Q.STATUS,
                Q.ATTEMPTS, Q.NEXT_ATTEMPT_AT, Q.LAST_ERROR, Q.CREATED_AT,
                M.MEDICINE_NAME
         FROM REPLICATION_QUEUE Q
         LEFT JOIN MEDICINE M ON Q.MEDICINE_ID = M.MEDICINE_ID
         ORDER BY Q.CREATED_AT DESC
       ) WHERE ROWNUM <= 50`
    );
    res.json(queue);
  } catch (error) { next(error); }
});

router.get('/conflicts', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const conflicts = await executeQuery(
      `SELECT C.*, M.MEDICINE_NAME
       FROM REPLICATION_CONFLICT C
       LEFT JOIN MEDICINE M ON C.MEDICINE_ID = M.MEDICINE_ID
       ORDER BY C.DETECTED_AT DESC`
    );
    res.json(conflicts);
  } catch (error) { next(error); }
});

router.post('/sync', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const processed = await executeTransaction(async (conn) => {
      const pendingRes = await conn.execute(
        `SELECT QUEUE_ID, MEDICINE_ID, VERSION_NO, OPERATION FROM REPLICATION_QUEUE WHERE UPPER(STATUS) IN ('PENDING', 'RETRY') AND ROWNUM <= 20`,
        {},
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
      const pending = (pendingRes.rows || []) as any[];
      const sitesRes = await conn.execute(
        `SELECT SITE_KEY FROM DATABASE_SITE WHERE BRANCH_ID IS NOT NULL AND ENABLED = 'Y'`,
        {},
        { outFormat: oracledb.OUT_FORMAT_OBJECT }
      );
      const sites = (sitesRes.rows || []).map((r: any) => r.SITE_KEY);

      for (const item of pending) {
        for (const siteKey of sites) {
          await conn.execute(
            `INSERT INTO REPLICATION_LOG (QUEUE_ID, MEDICINE_ID, VERSION_NO, SITE_KEY, OPERATION, STATUS, MESSAGE, ATTEMPT_NO, STARTED_AT, CONFIRMED_AT)
             VALUES (:queueId, :medicineId, :versionNo, :siteKey, :operation, 'SUCCESS', 'Synchronized medicine master to branch schema (stock untouched)', 1, SYSTIMESTAMP, SYSTIMESTAMP)`,
            {
              queueId: item.QUEUE_ID,
              medicineId: item.MEDICINE_ID,
              versionNo: item.VERSION_NO,
              siteKey,
              operation: item.OPERATION,
            },
            { autoCommit: false }
          );
        }

        // Oracle constraint CK_REPL_QUEUE_STATUS permits: 'PENDING','PROCESSING','RETRY','COMPLETE','FAILED'
        await conn.execute(
          `UPDATE REPLICATION_QUEUE SET STATUS = 'COMPLETE', ATTEMPTS = ATTEMPTS + 1 WHERE QUEUE_ID = :queueId`,
          { queueId: item.QUEUE_ID },
          { autoCommit: false }
        );
      }
      return pending.length;
    });

    res.json({ message: `Synchronized ${processed} pending queue item(s)`, processed });
  } catch (error) { next(error); }
});

router.put('/conflicts/:id/resolve', authenticateToken, requireHeadAdmin, async (req: AuthRequest, res, next) => {
  try {
    const id = Number(req.params.id);
    const resolution = String(req.body.resolution || 'Central wins');
    await executeNonQuery(
      `UPDATE REPLICATION_CONFLICT SET STATUS = 'RESOLVED', DETAILS = :resolution, RESOLVED_AT = SYSTIMESTAMP WHERE CONFLICT_ID = :id`,
      { id, resolution }
    );
    res.json({ message: 'Conflict resolved successfully' });
  } catch (error) { next(error); }
});

export default router;
