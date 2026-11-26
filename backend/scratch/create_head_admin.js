require('dotenv').config({path: 'C:/Users/Aswinkumar/OneDrive/Desktop/ADBMS  PROJECT/backend/.env'});
const oracledb = require('oracledb');
(async () => {
  try {
    await oracledb.createPool({
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      connectString: process.env.DB_CONNECTION_STRING,
      poolMin: parseInt(process.env.DB_POOL_MIN),
      poolMax: parseInt(process.env.DB_POOL_MAX),
      poolIncrement: parseInt(process.env.DB_POOL_INCREMENT)
    });
    const conn = await oracledb.getConnection();
    // get HEAD_ADMIN role id
    const roleRes = await conn.execute(`SELECT ROLE_ID FROM ROLE WHERE ROLE_NAME = 'HEAD_ADMIN'`, [], {outFormat: oracledb.OUT_FORMAT_OBJECT});
    if (!roleRes.rows.length) { console.error('HEAD_ADMIN role not found'); process.exit(1); }
    const roleId = roleRes.rows[0].ROLE_ID;
    // insert user
    const userInsert = `INSERT INTO APP_USER (EMAIL, FULL_NAME, PASSWORD_HASH, STATUS, FAILED_LOGIN_COUNT, CREATED_AT, BRANCH_ID)
      VALUES (:email, :fullName, :pwd, 'ACTIVE', 0, SYSTIMESTAMP, NULL)
      RETURNING USER_ID INTO :userId`;
    const bindVars = {
      email: 'head.admin@medibranch.com',
      fullName: 'Head Admin',
      pwd: '$2b$10$81Qz789l2JifjjPjRSyzUOuJfHwPH/o/A.49Up.oXBTUXYvvg9SR6',
      userId: {dir: oracledb.BIND_OUT, type: oracledb.NUMBER}
    };
    const res = await conn.execute(userInsert, bindVars, {autoCommit:false});
    const userId = res.outBinds.userId[0];
    // insert user_role
    await conn.execute(`INSERT INTO USER_ROLE (USER_ID, ROLE_ID, BRANCH_ID) VALUES (:uid, :rid, NULL)`, {uid:userId, rid:roleId}, {autoCommit:false});
    await conn.commit();
    console.log('Head admin created, userId', userId);
  } catch (err) {
    console.error('Error:', err);
    process.exit(1);
  } finally {
    try { await oracledb.getPool().close(0); } catch(e){}
  }
})();
