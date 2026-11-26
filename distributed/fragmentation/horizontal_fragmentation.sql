-- =====================================================
-- Horizontal Fragmentation Implementation
-- Oracle Database 11g XE Compatible
-- =====================================================
-- This script implements logical horizontal fragmentation
-- for branch-specific data within a single Oracle instance.
-- NOTE: This is LOGICAL fragmentation for demonstration.
-- Physical fragmentation would require separate database instances.
-- =====================================================

-- Connect as medibranch user
-- CONNECT medibranch/Medibranch@123

-- =====================================================
-- Create Fragment Views for Sales Data
-- =====================================================

-- Sales Fragment for Coimbatore (Branch ID = 1)
CREATE OR REPLACE VIEW SALES_CBE AS
SELECT * FROM SALES WHERE BRANCH_ID = 1;

-- Sales Fragment for Chennai (Branch ID = 2)
CREATE OR REPLACE VIEW SALES_CHN AS
SELECT * FROM SALES WHERE BRANCH_ID = 2;

-- Sales Fragment for Madurai (Branch ID = 3)
CREATE OR REPLACE VIEW SALES_MDU AS
SELECT * FROM SALES WHERE BRANCH_ID = 3;

-- =====================================================
-- Create Fragment Views for Branch Stock Data
-- =====================================================

-- Stock Fragment for Coimbatore (Branch ID = 1)
CREATE OR REPLACE VIEW STOCK_CBE AS
SELECT * FROM BRANCH_STOCK WHERE BRANCH_ID = 1;

-- Stock Fragment for Chennai (Branch ID = 2)
CREATE OR REPLACE VIEW STOCK_CHN AS
SELECT * FROM BRANCH_STOCK WHERE BRANCH_ID = 2;

-- Stock Fragment for Madurai (Branch ID = 3)
CREATE OR REPLACE VIEW STOCK_MDU AS
SELECT * FROM BRANCH_STOCK WHERE BRANCH_ID = 3;

-- =====================================================
-- Create Fragment View for Stock Movements
-- =====================================================

CREATE OR REPLACE VIEW STOCK_MOVEMENT_CBE AS
SELECT * FROM STOCK_MOVEMENT WHERE BRANCH_ID = 1;

CREATE OR REPLACE VIEW STOCK_MOVEMENT_CHN AS
SELECT * FROM STOCK_MOVEMENT WHERE BRANCH_ID = 2;

CREATE OR REPLACE VIEW STOCK_MOVEMENT_MDU AS
SELECT * FROM STOCK_MOVEMENT WHERE BRANCH_ID = 3;

-- =====================================================
-- Insert Fragment Metadata
-- =====================================================

INSERT INTO FRAGMENT_METADATA (FRAGMENT_NAME, SOURCE_TABLE, FRAGMENTATION_CONDITION, ALLOCATED_DATABASE, RECORD_COUNT, STATUS)
VALUES ('SALES_CBE', 'SALES', 'BRANCH_ID = 1', 'DB-CBE', (SELECT COUNT(*) FROM SALES_CBE), 'active');

INSERT INTO FRAGMENT_METADATA (FRAGMENT_NAME, SOURCE_TABLE, FRAGMENTATION_CONDITION, ALLOCATED_DATABASE, RECORD_COUNT, STATUS)
VALUES ('SALES_CHN', 'SALES', 'BRANCH_ID = 2', 'DB-CHN', (SELECT COUNT(*) FROM SALES_CHN), 'active');

INSERT INTO FRAGMENT_METADATA (FRAGMENT_NAME, SOURCE_TABLE, FRAGMENTATION_CONDITION, ALLOCATED_DATABASE, RECORD_COUNT, STATUS)
VALUES ('SALES_MDU', 'SALES', 'BRANCH_ID = 3', 'DB-MDU', (SELECT COUNT(*) FROM SALES_MDU), 'active');

INSERT INTO FRAGMENT_METADATA (FRAGMENT_NAME, SOURCE_TABLE, FRAGMENTATION_CONDITION, ALLOCATED_DATABASE, RECORD_COUNT, STATUS)
VALUES ('STOCK_CBE', 'BRANCH_STOCK', 'BRANCH_ID = 1', 'DB-CBE', (SELECT COUNT(*) FROM STOCK_CBE), 'active');

INSERT INTO FRAGMENT_METADATA (FRAGMENT_NAME, SOURCE_TABLE, FRAGMENTATION_CONDITION, ALLOCATED_DATABASE, RECORD_COUNT, STATUS)
VALUES ('STOCK_CHN', 'BRANCH_STOCK', 'BRANCH_ID = 2', 'DB-CHN', (SELECT COUNT(*) FROM STOCK_CHN), 'active');

INSERT INTO FRAGMENT_METADATA (FRAGMENT_NAME, SOURCE_TABLE, FRAGMENTATION_CONDITION, ALLOCATED_DATABASE, RECORD_COUNT, STATUS)
VALUES ('STOCK_MDU', 'BRANCH_STOCK', 'BRANCH_ID = 3', 'DB-MDU', (SELECT COUNT(*) FROM STOCK_MDU), 'active');

COMMIT;

-- =====================================================
-- Fragment Selection Queries
-- =====================================================

-- Query: Get total sales from all branches (Union of fragments)
SELECT 'TOTAL_SALES_ALL_BRANCHES' AS QUERY_TYPE,
       (SELECT NVL(SUM(FINAL_AMOUNT), 0) FROM SALES_CBE) +
       (SELECT NVL(SUM(FINAL_AMOUNT), 0) FROM SALES_CHN) +
       (SELECT NVL(SUM(FINAL_AMOUNT), 0) FROM SALES_MDU) AS TOTAL
FROM DUAL;

-- Query: Get sales for specific branch using fragment
SELECT * FROM SALES_CBE WHERE SALE_DATE >= TRUNC(SYSDATE) - 7;

-- Query: Reconstruct complete sales from fragments
SELECT * FROM SALES_CBE
UNION ALL
SELECT * FROM SALES_CHN
UNION ALL
SELECT * FROM SALES_MDU
ORDER BY SALE_DATE DESC;

-- =====================================================
-- Fragmentation Verification
-- =====================================================

-- Verify that union of fragments equals complete table
SELECT 'FRAGMENTATION_VERIFICATION' AS TEST,
       (SELECT COUNT(*) FROM SALES) AS TOTAL_COUNT,
       (SELECT COUNT(*) FROM (SELECT * FROM SALES_CBE UNION ALL SELECT * FROM SALES_CHN UNION ALL SELECT * FROM SALES_MDU)) AS FRAGMENT_COUNT,
       CASE
         WHEN (SELECT COUNT(*) FROM SALES) = (SELECT COUNT(*) FROM (SELECT * FROM SALES_CBE UNION ALL SELECT * FROM SALES_CHN UNION ALL SELECT * FROM SALES_MDU))
         THEN 'PASS'
         ELSE 'FAIL'
       END AS RESULT
FROM DUAL;
