-- =====================================================
-- MediBranch Database Schema Creation
-- Oracle Database 11g XE Compatible
-- =====================================================

-- Create MEDIBRANCH user
-- DROP USER medibranch CASCADE;
CREATE USER medibranch IDENTIFIED BY Medibranch@123
  DEFAULT TABLESPACE USERS
  TEMPORARY TABLESPACE TEMP
  QUOTA UNLIMITED ON USERS;

-- Grant necessary privileges
GRANT CREATE SESSION TO medibranch;
GRANT CREATE TABLE TO medibranch;
GRANT CREATE SEQUENCE TO medibranch;
GRANT CREATE VIEW TO medibranch;
GRANT CREATE PROCEDURE TO medibranch;
GRANT CREATE TRIGGER TO medibranch;
GRANT CREATE TYPE TO medibranch;
GRANT CREATE DATABASE LINK TO medibranch;

-- Grant access to system views for monitoring
GRANT SELECT ON V_$SESSION TO medibranch;
GRANT SELECT ON V_$DATABASE TO medibranch;

COMMIT;
