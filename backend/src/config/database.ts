import oracledb from 'oracledb';
import dotenv from 'dotenv';

dotenv.config();

const dbConfig = {
  user: process.env.DB_USER || 'medibranch',
  password: process.env.DB_PASSWORD || 'Medibranch@123',
  connectString: process.env.DB_CONNECTION_STRING || 'localhost:1521/xe',
  poolMin: parseInt(process.env.DB_POOL_MIN || '2'),
  poolMax: parseInt(process.env.DB_POOL_MAX || '10'),
  poolIncrement: parseInt(process.env.DB_POOL_INCREMENT || '1'),
};

let pool: oracledb.Pool | null = null;

export async function initializeDatabase(): Promise<void> {
  try {
    pool = await oracledb.createPool({
      user: dbConfig.user,
      password: dbConfig.password,
      connectString: dbConfig.connectString,
      poolMin: dbConfig.poolMin,
      poolMax: dbConfig.poolMax,
      poolIncrement: dbConfig.poolIncrement,
    });

    console.log('✅ Oracle Database connection pool created successfully');
  } catch (error) {
    console.error('❌ Error creating database connection pool:', error);
    throw error;
  }
}

export async function getConnection(): Promise<oracledb.Connection> {
  if (!pool) {
    throw new Error('Database pool not initialized');
  }

  try {
    const connection = await pool.getConnection();
    return connection;
  } catch (error) {
    console.error('❌ Error getting database connection:', error);
    throw error;
  }
}

export async function releaseConnection(connection: oracledb.Connection): Promise<void> {
  try {
    if (connection) {
      await connection.close();
    }
  } catch (error) {
    console.error('❌ Error releasing database connection:', error);
  }
}

export async function closeDatabasePool(): Promise<void> {
  try {
    if (pool) {
      await pool.close(10);
      pool = null;
      console.log('✅ Database connection pool closed');
    }
  } catch (error) {
    console.error('❌ Error closing database connection pool:', error);
    throw error;
  }
}

export async function executeQuery<T = any>(
  sql: string,
  binds: any = {},
  options: oracledb.ExecuteOptions = {}
): Promise<T[]> {
  let connection: oracledb.Connection | null = null;

  try {
    connection = await getConnection();
    const result = await connection.execute(sql, binds, {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
      ...options,
    });

    return (result.rows as unknown) as T[];
  } catch (error) {
    console.error('❌ Error executing query:', error);
    throw error;
  } finally {
    if (connection) {
      await releaseConnection(connection);
    }
  }
}

export async function executeNonQuery(
  sql: string,
  binds: any = {},
  options: oracledb.ExecuteOptions = {}
): Promise<oracledb.Result> {
  let connection: oracledb.Connection | null = null;

  try {
    connection = await getConnection();
    const result = await connection.execute(sql, binds, {
      autoCommit: true,
      outFormat: oracledb.OUT_FORMAT_OBJECT,
      ...options,
    });

    return result;
  } catch (error) {
    console.error('❌ Error executing non-query:', error);
    throw error;
  } finally {
    if (connection) {
      await releaseConnection(connection);
    }
  }
}

export async function executeTransaction<T>(
  callback: (connection: oracledb.Connection) => Promise<T>
): Promise<T> {
  let connection: oracledb.Connection | null = null;

  try {
    connection = await getConnection();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    console.error('❌ Error executing transaction:', error);
    throw error;
  } finally {
    if (connection) {
      await releaseConnection(connection);
    }
  }
}

export default dbConfig;
