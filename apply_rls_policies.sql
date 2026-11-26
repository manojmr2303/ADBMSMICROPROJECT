-- Apply Row-Level Security Policies
CONNECT medibranch/Medibranch123@localhost:1521/xe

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

COMMIT;
