import oracledb from 'oracledb';
import { executeNonQuery } from '../config/database';

export interface AuditParams {
  userId?: number | null;
  actionName: string;
  entityName?: string;
  entityId?: string | number | null;
  details?: string;
  ipAddress?: string;
}

export async function logAudit(params: AuditParams): Promise<void> {
  try {
    await executeNonQuery(
      `INSERT INTO AUDIT_LOG (USER_ID, ACTION_NAME, ENTITY_NAME, ENTITY_ID, DETAILS, IP_ADDRESS, CREATED_AT)
       VALUES (:userId, :actionName, :entityName, :entityId, :details, :ipAddress, SYSTIMESTAMP)`,
      {
        userId: params.userId ?? null,
        actionName: params.actionName.slice(0, 100),
        entityName: params.entityName ? params.entityName.slice(0, 50) : null,
        entityId: params.entityId != null ? String(params.entityId).slice(0, 50) : null,
        details: params.details ? params.details.slice(0, 490) : null,
        ipAddress: params.ipAddress ? params.ipAddress.slice(0, 50) : null,
      }
    );
  } catch (err) {
    console.error('Audit log error (non-fatal):', err);
  }
}

export async function logAuditInConn(conn: oracledb.Connection, params: AuditParams): Promise<void> {
  try {
    await conn.execute(
      `INSERT INTO AUDIT_LOG (USER_ID, ACTION_NAME, ENTITY_NAME, ENTITY_ID, DETAILS, IP_ADDRESS, CREATED_AT)
       VALUES (:userId, :actionName, :entityName, :entityId, :details, :ipAddress, SYSTIMESTAMP)`,
      {
        userId: params.userId ?? null,
        actionName: params.actionName.slice(0, 100),
        entityName: params.entityName ? params.entityName.slice(0, 50) : null,
        entityId: params.entityId != null ? String(params.entityId).slice(0, 50) : null,
        details: params.details ? params.details.slice(0, 490) : null,
        ipAddress: params.ipAddress ? params.ipAddress.slice(0, 50) : null,
      },
      { autoCommit: false }
    );
  } catch (err) {
    console.error('Audit log in conn error (non-fatal):', err);
  }
}
