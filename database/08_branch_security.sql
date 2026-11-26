-- =====================================================
-- Branch Isolation Security Implementation
-- Oracle Database 11g XE Compatible
-- =====================================================

-- Connect as system/manager
-- CONNECT system/manager@localhost:1521/xe

-- =====================================================
-- Step 1: Create Branch-Specific Users
-- =====================================================

-- Central User (Full Access - Head Office)
CREATE USER medibranch_central IDENTIFIED BY Central123
  DEFAULT TABLESPACE USERS
  TEMPORARY TABLESPACE TEMP
  QUOTA UNLIMITED ON USERS;

-- Branch Users (Restricted Access)
CREATE USER medibranch_cbe IDENTIFIED BY Cbe123
  DEFAULT TABLESPACE USERS
  TEMPORARY TABLESPACE TEMP
  QUOTA UNLIMITED ON USERS;

CREATE USER medibranch_chn IDENTIFIED BY Chn123
  DEFAULT TABLESPACE USERS
  TEMPORARY TABLESPACE TEMP
  QUOTA UNLIMITED ON USERS;

CREATE USER medibranch_mdu IDENTIFIED BY Mdu123
  DEFAULT TABLESPACE USERS
  TEMPORARY TABLESPACE TEMP
  QUOTA UNLIMITED ON USERS;

-- =====================================================
-- Step 2: Grant Basic Privileges
-- =====================================================

-- Central User: Full access to medibranch schema
GRANT CREATE SESSION TO medibranch_central;
GRANT SELECT ANY TABLE TO medibranch_central;
GRANT INSERT ANY TABLE TO medibranch_central;
GRANT UPDATE ANY TABLE TO medibranch_central;
GRANT DELETE ANY TABLE TO medibranch_central;

-- Branch Users: Basic session and object privileges
GRANT CREATE SESSION TO medibranch_cbe;
GRANT CREATE SESSION TO medibranch_chn;
GRANT CREATE SESSION TO medibranch_mdu;

-- Grant access to medibranch tables
BEGIN
  FOR t IN (SELECT table_name FROM all_tables WHERE owner = 'MEDIBRANCH') LOOP
    EXECUTE IMMEDIATE 'GRANT SELECT, INSERT, UPDATE, DELETE ON MEDIBRANCH.' || t.table_name || ' TO medibranch_cbe';
    EXECUTE IMMEDIATE 'GRANT SELECT, INSERT, UPDATE, DELETE ON MEDIBRANCH.' || t.table_name || ' TO medibranch_chn';
    EXECUTE IMMEDIATE 'GRANT SELECT, INSERT, UPDATE, DELETE ON MEDIBRANCH.' || t.table_name || ' TO medibranch_mdu';
  END LOOP;
END;
/

-- =====================================================
-- Step 3: Create Row-Level Security Function
-- =====================================================

CONNECT medibranch/Medibranch123@localhost:1521/xe

CREATE OR REPLACE FUNCTION branch_security_predicate (
  p_schema IN VARCHAR2,
  p_object IN VARCHAR2
) RETURN VARCHAR2 IS
  v_branch_id NUMBER;
  v_username VARCHAR2(30);
BEGIN
  v_username := USER;

  -- Determine branch ID based on user
  IF v_username = 'MEDIBRANCH_CBE' THEN
    v_branch_id := 1;  -- Coimbatore
  ELSIF v_username = 'MEDIBRANCH_CHN' THEN
    v_branch_id := 2;  -- Chennai
  ELSIF v_username = 'MEDIBRANCH_MDU' THEN
    v_branch_id := 3;  -- Madurai
  ELSIF v_username = 'MEDIBRANCH_CENTRAL' OR v_username = 'MEDIBRANCH' THEN
    -- Central users - no restriction
    RETURN NULL;
  ELSE
    -- Unknown user - no access
    RETURN '1=0';
  END IF;

  -- Return predicate for filtering
  RETURN 'BRANCH_ID = ' || v_branch_id;
END branch_security_predicate;
/

-- =====================================================
-- Step 4: Apply Row-Level Security Policies
-- =====================================================

-- Function to add policy to all relevant tables
DECLARE
  CURSOR c_tables IS
    SELECT table_name
    FROM user_tables
    WHERE table_name IN (
      'SALES', 'SALE_DETAIL', 'BRANCH_STOCK', 'PURCHASE',
      'PURCHASE_DETAIL', 'EMPLOYEE', 'CUSTOMER'
    );
BEGIN
  FOR t IN c_tables LOOP
    BEGIN
      DBMS_RLS.ADD_POLICY(
        object_schema => 'MEDIBRANCH',
        object_name => t.table_name,
        policy_name => 'BRANCH_' || t.table_name || '_POLICY',
        function_schema => 'MEDIBRANCH',
        policy_function => 'BRANCH_SECURITY_PREDICATE',
        statement_types => 'SELECT, INSERT, UPDATE, DELETE',
        enable => TRUE
      );
      DBMS_OUTPUT.PUT_LINE('Policy added to ' || t.table_name);
    EXCEPTION
      WHEN OTHERS THEN
        DBMS_OUTPUT.PUT_LINE('Error adding policy to ' || t.table_name || ': ' || SQLERRM);
    END;
  END LOOP;
END;
/

-- =====================================================
-- Step 5: Create Views for Master Data (No Branch Filter)
-- =====================================================

-- Master data tables (shared across all branches)
-- Medicines, Suppliers - accessible to all
-- No RLS needed for these

-- =====================================================
-- Step 6: Test the Security
-- =====================================================

-- Test with central user (should see all branches)
-- CONNECT medibranch_central/Central123@localhost:1521/xe
-- SELECT COUNT(*) FROM SALES;  -- Should return all sales

-- Test with branch user (should see only their branch)
-- CONNECT medibranch_cbe/Cbe123@localhost:1521/xe
-- SELECT COUNT(*) FROM SALES;  -- Should return only CBE sales

COMMIT;
