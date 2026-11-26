require('dotenv').config({path:'C:/Users/Aswinkumar/OneDrive/Desktop/ADBMS  PROJECT/backend/.env'});
const oracledb = require('oracledb');
(async()=>{try{await oracledb.createPool({user:process.env.DB_USER,password:process.env.DB_PASSWORD,connectString:process.env.DB_CONNECTION_STRING,poolMin:parseInt(process.env.DB_POOL_MIN),poolMax:parseInt(process.env.DB_POOL_MAX),poolIncrement:parseInt(process.env.DB_POOL_INCREMENT)});
 const conn=await oracledb.getConnection();
 const res=await conn.execute(`SELECT USER_ID, EMAIL, FULL_NAME, STATUS FROM APP_USER WHERE EMAIL = :email`,[{email:'head.admin@medibranch.com'}],{outFormat:oracledb.OUT_FORMAT_OBJECT});
 console.log('Result:',res.rows);
 await conn.close();
 await oracledb.getPool().close(0);
 }catch(e){console.error('Error:',e);process.exit(1);} })();