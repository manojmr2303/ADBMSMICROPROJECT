-- =====================================================
-- Database Health Monitoring
-- Oracle Database 11g XE Compatible
-- =====================================================
-- This script monitors the health of all database sites
-- and logs status, response time, and availability.
-- =====================================================

-- Connect as medibranch user
-- CONNECT medibranch/Medibranch@123

-- =====================================================
-- Health Check Procedure
-- =====================================================

CREATE OR REPLACE PROCEDURE CHECK_DATABASE_HEALTH
AS
  v_start_time NUMBER;
  v_end_time NUMBER;
  v_response_time NUMBER;
  v_error_count NUMBER;
  v_status VARCHAR2(20);
  v_site_id VARCHAR2(50);
BEGIN
  -- Check Central Database
  v_site_id := 'DB-CENTRAL';
  v_start_time := DBMS_UTILITY.GET_TIME;

  BEGIN
    -- Simple query to test connectivity
    SELECT COUNT(*) INTO v_error_count FROM DUAL;

    v_end_time := DBMS_UTILITY.GET_TIME;
    v_response_time := (v_end_time - v_start_time) / 100;
    v_status := 'online';
    v_error_count := 0;

    -- Update database site status
    UPDATE DATABASE_SITE
    SET CONNECTION_STATUS = v_status,
        LAST_HEALTH_CHECK = SYSDATE,
        RESPONSE_TIME = v_response_time
    WHERE SITE_ID = v_site_id;

    -- Log health check
    INSERT INTO DATABASE_HEALTH_LOG (DATABASE_SITE, STATUS, RESPONSE_TIME, ERROR_COUNT, TIMESTAMP)
    VALUES (v_site_id, v_status, v_response_time, v_error_count, SYSDATE);

  EXCEPTION
    WHEN OTHERS THEN
      v_status := 'offline';
      v_response_time := 0;
      v_error_count := 1;

      UPDATE DATABASE_SITE
      SET CONNECTION_STATUS = v_status,
          LAST_HEALTH_CHECK = SYSDATE,
          RESPONSE_TIME = NULL,
          FAILED_REQUEST_COUNT = FAILED_REQUEST_COUNT + 1
      WHERE SITE_ID = v_site_id;

      INSERT INTO DATABASE_HEALTH_LOG (DATABASE_SITE, STATUS, RESPONSE_TIME, ERROR_COUNT, TIMESTAMP)
      VALUES (v_site_id, v_status, v_response_time, v_error_count, SYSDATE);
  END;

  -- Check Coimbatore Branch Database
  v_site_id := 'DB-CBE';
  v_start_time := DBMS_UTILITY.GET_TIME;

  BEGIN
    SELECT COUNT(*) INTO v_error_count FROM BRANCH WHERE BRANCH_ID = 1;

    v_end_time := DBMS_UTILITY.GET_TIME;
    v_response_time := (v_end_time - v_start_time) / 100;
    v_status := 'online';
    v_error_count := 0;

    UPDATE DATABASE_SITE
    SET CONNECTION_STATUS = v_status,
        LAST_HEALTH_CHECK = SYSDATE,
        RESPONSE_TIME = v_response_time
    WHERE SITE_ID = v_site_id;

    INSERT INTO DATABASE_HEALTH_LOG (DATABASE_SITE, STATUS, RESPONSE_TIME, ERROR_COUNT, TIMESTAMP)
    VALUES (v_site_id, v_status, v_response_time, v_error_count, SYSDATE);

  EXCEPTION
    WHEN OTHERS THEN
      v_status := 'offline';
      v_response_time := 0;
      v_error_count := 1;

      UPDATE DATABASE_SITE
      SET CONNECTION_STATUS = v_status,
          LAST_HEALTH_CHECK = SYSDATE,
          RESPONSE_TIME = NULL,
          FAILED_REQUEST_COUNT = FAILED_REQUEST_COUNT + 1
      WHERE SITE_ID = v_site_id;

      INSERT INTO DATABASE_HEALTH_LOG (DATABASE_SITE, STATUS, RESPONSE_TIME, ERROR_COUNT, TIMESTAMP)
      VALUES (v_site_id, v_status, v_response_time, v_error_count, SYSDATE);
  END;

  -- Check Chennai Branch Database
  v_site_id := 'DB-CHN';
  v_start_time := DBMS_UTILITY.GET_TIME;

  BEGIN
    SELECT COUNT(*) INTO v_error_count FROM BRANCH WHERE BRANCH_ID = 2;

    v_end_time := DBMS_UTILITY.GET_TIME;
    v_response_time := (v_end_time - v_start_time) / 100;
    v_status := 'online';
    v_error_count := 0;

    UPDATE DATABASE_SITE
    SET CONNECTION_STATUS = v_status,
        LAST_HEALTH_CHECK = SYSDATE,
        RESPONSE_TIME = v_response_time
    WHERE SITE_ID = v_site_id;

    INSERT INTO DATABASE_HEALTH_LOG (DATABASE_SITE, STATUS, RESPONSE_TIME, ERROR_COUNT, TIMESTAMP)
    VALUES (v_site_id, v_status, v_response_time, v_error_count, SYSDATE);

  EXCEPTION
    WHEN OTHERS THEN
      v_status := 'offline';
      v_response_time := 0;
      v_error_count := 1;

      UPDATE DATABASE_SITE
      SET CONNECTION_STATUS = v_status,
          LAST_HEALTH_CHECK = SYSDATE,
          RESPONSE_TIME = NULL,
          FAILED_REQUEST_COUNT = FAILED_REQUEST_COUNT + 1
      WHERE SITE_ID = v_site_id;

      INSERT INTO DATABASE_HEALTH_LOG (DATABASE_SITE, STATUS, RESPONSE_TIME, ERROR_COUNT, TIMESTAMP)
      VALUES (v_site_id, v_status, v_response_time, v_error_count, SYSDATE);
  END;

  -- Check Madurai Branch Database
  v_site_id := 'DB-MDU';
  v_start_time := DBMS_UTILITY.GET_TIME;

  BEGIN
    SELECT COUNT(*) INTO v_error_count FROM BRANCH WHERE BRANCH_ID = 3;

    v_end_time := DBMS_UTILITY.GET_TIME;
    v_response_time := (v_end_time - v_start_time) / 100;
    v_status := 'online';
    v_error_count := 0;

    UPDATE DATABASE_SITE
    SET CONNECTION_STATUS = v_status,
        LAST_HEALTH_CHECK = SYSDATE,
        RESPONSE_TIME = v_response_time
    WHERE SITE_ID = v_site_id;

    INSERT INTO DATABASE_HEALTH_LOG (DATABASE_SITE, STATUS, RESPONSE_TIME, ERROR_COUNT, TIMESTAMP)
    VALUES (v_site_id, v_status, v_response_time, v_error_count, SYSDATE);

  EXCEPTION
    WHEN OTHERS THEN
      v_status := 'offline';
      v_response_time := 0;
      v_error_count := 1;

      UPDATE DATABASE_SITE
      SET CONNECTION_STATUS = v_status,
          LAST_HEALTH_CHECK = SYSDATE,
          RESPONSE_TIME = NULL,
          FAILED_REQUEST_COUNT = FAILED_REQUEST_COUNT + 1
      WHERE SITE_ID = v_site_id;

      INSERT INTO DATABASE_HEALTH_LOG (DATABASE_SITE, STATUS, RESPONSE_TIME, ERROR_COUNT, TIMESTAMP)
    VALUES (v_site_id, v_status, v_response_time, v_error_count, SYSDATE);
  END;

  -- Calculate availability percentage for each site
  FOR site_rec IN (SELECT SITE_ID FROM DATABASE_SITE) LOOP
    UPDATE DATABASE_SITE
    SET AVAILABILITY_PERCENTAGE =
      (SELECT ROUND((COUNT(CASE WHEN STATUS = 'online' THEN 1 END) * 100.0) / COUNT(*), 2)
       FROM DATABASE_HEALTH_LOG
       WHERE DATABASE_SITE = site_rec.SITE_ID
       AND TIMESTAMP >= SYSDATE - 1) -- Last 24 hours
    WHERE SITE_ID = site_rec.SITE_ID;
  END LOOP;

  COMMIT;
END;
/

-- =====================================================
-- Execute Health Check
-- =====================================================

BEGIN
  CHECK_DATABASE_HEALTH;
END;
/

-- =====================================================
-- View Health Status
-- =====================================================

SELECT
  SITE_ID,
  SITE_NAME,
  SITE_TYPE,
  CONNECTION_STATUS,
  RESPONSE_TIME,
  FAILED_REQUEST_COUNT,
  AVAILABILITY_PERCENTAGE,
  LAST_HEALTH_CHECK
FROM DATABASE_SITE
ORDER BY SITE_TYPE, SITE_ID;

-- =====================================================
-- View Recent Health Logs
-- =====================================================

SELECT
  LOG_ID,
  DATABASE_SITE,
  STATUS,
  RESPONSE_TIME,
  ERROR_COUNT,
  TIMESTAMP
FROM DATABASE_HEALTH_LOG
ORDER BY TIMESTAMP DESC
FETCH FIRST 20 ROWS ONLY;

COMMIT;
