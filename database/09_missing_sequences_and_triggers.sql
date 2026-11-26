-- =====================================================
-- MediBranch: Add Missing Sequences & Auto-ID Triggers
-- Ensures INSERTs without explicit PKs auto-generate IDs
-- safely above any existing rows in Oracle 11g XE.
-- =====================================================

DECLARE
  PROCEDURE ensure_seq_and_trigger(
    p_table_name IN VARCHAR2,
    p_pk_col     IN VARCHAR2,
    p_seq_name   IN VARCHAR2,
    p_trg_name   IN VARCHAR2
  ) IS
    v_cnt     NUMBER;
    v_max_id  NUMBER;
  BEGIN
    SELECT COUNT(*) INTO v_cnt FROM user_sequences WHERE sequence_name = UPPER(p_seq_name);
    IF v_cnt = 0 THEN
      EXECUTE IMMEDIATE 'SELECT NVL(MAX(' || p_pk_col || '), 0) + 1 FROM ' || p_table_name INTO v_max_id;
      EXECUTE IMMEDIATE 'CREATE SEQUENCE ' || p_seq_name || ' START WITH ' || v_max_id || ' INCREMENT BY 1 NOCACHE';
    END IF;

    EXECUTE IMMEDIATE
      'CREATE OR REPLACE TRIGGER ' || p_trg_name ||
      ' BEFORE INSERT ON ' || p_table_name ||
      ' FOR EACH ROW BEGIN ' ||
      ' IF :NEW.' || p_pk_col || ' IS NULL THEN ' ||
      '   SELECT ' || p_seq_name || '.NEXTVAL INTO :NEW.' || p_pk_col || ' FROM DUAL; ' ||
      ' END IF; ' ||
      ' END;';
  END;
BEGIN
  ensure_seq_and_trigger('BRANCH_STOCK',    'STOCK_ID',    'SQ_BRANCH_STOCK',    'TR_BRANCH_STOCK_ID');
  ensure_seq_and_trigger('CUSTOMER',        'CUSTOMER_ID', 'SQ_CUSTOMER',        'TR_CUSTOMER_ID');
  ensure_seq_and_trigger('EMPLOYEE',        'EMPLOYEE_ID', 'SQ_EMPLOYEE',        'TR_EMPLOYEE_ID');
  ensure_seq_and_trigger('PAYMENT',         'PAYMENT_ID',  'SQ_PAYMENT',         'TR_PAYMENT_ID');
  ensure_seq_and_trigger('PURCHASE',        'PURCHASE_ID', 'SQ_PURCHASE',        'TR_PURCHASE_ID');
  ensure_seq_and_trigger('PURCHASE_DETAIL', 'DETAIL_ID',   'SQ_PURCHASE_DETAIL', 'TR_PURCHASE_DETAIL_ID');
  ensure_seq_and_trigger('SALES',           'SALE_ID',     'SQ_SALES',           'TR_SALES_ID');
  ensure_seq_and_trigger('SALE_DETAIL',     'DETAIL_ID',   'SQ_SALE_DETAIL',     'TR_SALE_DETAIL_ID');
  ensure_seq_and_trigger('STOCK_MOVEMENT',  'MOVEMENT_ID', 'SQ_STOCK_MOVEMENT',  'TR_STOCK_MOVEMENT_ID');
END;
/
