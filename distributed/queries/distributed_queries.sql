-- =====================================================

-- Distributed Query Processing

-- Oracle Database 11g XE Compatible
-- =====================================================
-- This script demonstrates distributed query execution
-- across logical fragments (branch-specific data).
-- =====================================================

-- Connect as medibranch user
-- CONNECT medibranch/Medibranch@123

-- =====================================================
-- Query 1: Total Sales Across All Branches
-- =====================================================

-- Distributed query that aggregates from all branch fragments
DECLARE
  v_start_time NUMBER;
  v_end_time NUMBER;
  v_execution_time NUMBER;
  v_total_sales NUMBER;
  v_sites_accessed VARCHAR2(500);
BEGIN
  v_start_time := DBMS_UTILITY.GET_TIME;

  -- Execute distributed query
  SELECT
    (SELECT NVL(SUM(FINAL_AMOUNT), 0) FROM SALES_CBE) +
    (SELECT NVL(SUM(FINAL_AMOUNT), 0) FROM SALES_CHN) +
    (SELECT NVL(SUM(FINAL_AMOUNT), 0) FROM SALES_MDU)
  INTO v_total_sales
  FROM DUAL;

  v_end_time := DBMS_UTILITY.GET_TIME;
  v_execution_time := (v_end_time - v_start_time) / 100;
  v_sites_accessed := 'DB-CBE,DB-CHN,DB-MDU';

  -- Log distributed query
  INSERT INTO DISTRIBUTED_QUERY_LOG (
    QUERY_NAME,
    QUERY_TYPE,
    DATABASE_SITES_ACCESSED,
    RECORDS_RETRIEVED,
    EXECUTION_TIME,
    STATUS,
    TIMESTAMP
  ) VALUES (
    'Total Sales Across Branches',
    'aggregate',
    v_sites_accessed,
    (SELECT COUNT(*) FROM SALES_CBE) +
    (SELECT COUNT(*) FROM SALES_CHN) +
    (SELECT COUNT(*) FROM SALES_MDU),
    v_execution_time,
    'success',
    SYSDATE
  );

  COMMIT;

  DBMS_OUTPUT.PUT_LINE('Total Sales: ' || v_total_sales);
  DBMS_OUTPUT.PUT_LINE('Execution Time: ' || v_execution_time || 'ms');
  DBMS_OUTPUT.PUT_LINE('Sites Accessed: ' || v_sites_accessed);
END;
/

-- =====================================================
-- Query 2: Medicine Availability Check Across Branches
-- =====================================================

DECLARE
  v_start_time NUMBER;
  v_end_time NUMBER;
  v_execution_time NUMBER;
  v_medicine_id NUMBER := 1; -- Paracetamol
  v_medicine_name VARCHAR2(100);
  v_sites_accessed VARCHAR2(500);
BEGIN
  v_start_time := DBMS_UTILITY.GET_TIME;

  -- Get medicine name
  SELECT MEDICINE_NAME INTO v_medicine_name
  FROM MEDICINE
  WHERE MEDICINE_ID = v_medicine_id;

  -- Check availability across all branches
  SELECT SUM(AVAILABLE_QUANTITY) INTO v_total_sales
  FROM (
    SELECT AVAILABLE_QUANTITY FROM STOCK_CBE WHERE MEDICINE_ID = v_medicine_id
    UNION ALL
    SELECT AVAILABLE_QUANTITY FROM STOCK_CHN WHERE MEDICINE_ID = v_medicine_id
    UNION ALL
    SELECT AVAILABLE_QUANTITY FROM STOCK_MDU WHERE MEDICINE_ID = v_medicine_id
  );

  v_end_time := DBMS_UTILITY.GET_TIME;
  v_execution_time := (v_end_time - v_start_time) / 100;
  v_sites_accessed := 'DB-CBE,DB-CHN,DB-MDU';

  -- Log distributed query
  INSERT INTO DISTRIBUTED_QUERY_LOG (
    QUERY_NAME,
    QUERY_TYPE,
    DATABASE_SITES_ACCESSED,
    RECORDS_RETRIEVED,
    EXECUTION_TIME,
    STATUS,
    TIMESTAMP
  ) VALUES (
    'Medicine Availability Check: ' || v_medicine_name,
    'lookup',
    v_sites_accessed,
    3,
    v_execution_time,
    'success',
    SYSDATE
  );

  COMMIT;

  DBMS_OUTPUT.PUT_LINE('Medicine: ' || v_medicine_name);
  DBMS_OUTPUT.PUT_LINE('Total Available: ' || v_total_sales);
  DBMS_OUTPUT.PUT_LINE('Execution Time: ' || v_execution_time || 'ms');
END;
/

-- =====================================================
-- Query 3: Branch-wise Customer Count
-- =====================================================

DECLARE
  v_start_time NUMBER;
  v_end_time NUMBER;
  v_execution_time NUMBER;
  v_sites_accessed VARCHAR2(500);
BEGIN
  v_start_time := DBMS_UTILITY.GET_TIME;

  -- Count customers from sales across all branches
  SELECT COUNT(DISTINCT CUSTOMER_ID) INTO v_total_sales
  FROM (
    SELECT CUSTOMER_ID FROM SALES_CBE WHERE CUSTOMER_ID IS NOT NULL
    UNION ALL
    SELECT CUSTOMER_ID FROM SALES_CHN WHERE CUSTOMER_ID IS NOT NULL
    UNION ALL
    SELECT CUSTOMER_ID FROM SALES_MDU WHERE CUSTOMER_ID IS NOT NULL
  );

  v_end_time := DBMS_UTILITY.GET_TIME;
  v_execution_time := (v_end_time - v_start_time) / 100;
  v_sites_accessed := 'DB-CBE,DB-CHN,DB-MDU';

  -- Log distributed query
  INSERT INTO DISTRIBUTED_QUERY_LOG (
    QUERY_NAME,
    QUERY_TYPE,
    DATABASE_SITES_ACCESSED,
    RECORDS_RETRIEVED,
    EXECUTION_TIME,
    STATUS,
    TIMESTAMP
  ) VALUES (
    'Branch-wise Customer Count',
    'aggregate',
    v_sites_accessed,
    v_total_sales,
    v_execution_time,
    'success',
    SYSDATE
  );

  COMMIT;

  DBMS_OUTPUT.PUT_LINE('Total Customers: ' || v_total_sales);
  DBMS_OUTPUT.PUT_LINE('Execution Time: ' || v_execution_time || 'ms');
END;
/

-- =====================================================
-- Query 4: Branch-wise Sales Comparison
-- =====================================================

SELECT
  'Coimbatore' AS BRANCH,
  (SELECT NVL(SUM(FINAL_AMOUNT), 0) FROM SALES_CBE) AS TOTAL_SALES
FROM DUAL
UNION ALL
SELECT
  'Chennai' AS BRANCH,
  (SELECT NVL(SUM(FINAL_AMOUNT), 0) FROM SALES_CHN) AS TOTAL_SALES
FROM DUAL
UNION ALL
SELECT
  'Madurai' AS BRANCH,
  (SELECT NVL(SUM(FINAL_AMOUNT), 0) FROM SALES_MDU) AS TOTAL_SALES
FROM DUAL;

-- =====================================================
-- Query 5: Low Stock Items Across All Branches
-- =====================================================

SELECT
  'Coimbatore' AS BRANCH,
  M.MEDICINE_NAME,
  BS.AVAILABLE_QUANTITY,
  BS.REORDER_LEVEL
FROM STOCK_CBE BS
JOIN MEDICINE M ON BS.MEDICINE_ID = M.MEDICINE_ID
WHERE BS.AVAILABLE_QUANTITY <= BS.REORDER_LEVEL
UNION ALL
SELECT
  'Chennai' AS BRANCH,
  M.MEDICINE_NAME,
  BS.AVAILABLE_QUANTITY,
  BS.REORDER_LEVEL
FROM STOCK_CHN BS
JOIN MEDICINE M ON BS.MEDICINE_ID = M.MEDICINE_ID
WHERE BS.AVAILABLE_QUANTITY <= BS.REORDER_LEVEL
UNION ALL
SELECT
  'Madurai' AS BRANCH,
  M.MEDICINE_NAME,
  BS.AVAILABLE_QUANTITY,
  BS.REORDER_LEVEL
FROM STOCK_MDU BS
JOIN MEDICINE M ON BS.MEDICINE_ID = M.MEDICINE_ID
WHERE BS.AVAILABLE_QUANTITY <= BS.REORDER_LEVEL
ORDER BY BRANCH, MEDICINE_NAME;

COMMIT;
