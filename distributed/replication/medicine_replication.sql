-- =====================================================
-- Medicine Master Replication Implementation
-- Oracle Database 11g XE Compatible
-- =====================================================
-- This script implements asynchronous replication of medicine master
-- from Central Database to Branch Databases.
-- NOTE: This is LOGICAL replication within a single Oracle instance.
-- Physical replication would require Oracle Streams or GoldenGate.
-- =====================================================

-- Connect as medibranch user
-- CONNECT medibranch/Medibranch@123

-- =====================================================
-- Create Replication Triggers for Medicine Table
-- =====================================================

-- Trigger for INSERT - Add to replication queue
CREATE OR REPLACE TRIGGER TRG_MEDICINE_REPL_INSERT
AFTER INSERT ON MEDICINE
FOR EACH ROW
DECLARE
  v_json CLOB;
BEGIN
  -- Create JSON representation of the record
  v_json := '{"id":' || :NEW.MEDICINE_ID ||
              ',"code":"' || :NEW.MEDICINE_CODE ||
              '","name":"' || :NEW.MEDICINE_NAME ||
              '","genericName":"' || :NEW.GENERIC_NAME ||
              '","unitPrice":' || :NEW.UNIT_PRICE ||
              ',"version":' || :NEW.VERSION || '}';

  -- Add to replication queue for all branch databases
  INSERT INTO REPLICATION_QUEUE (OPERATION, TABLE_NAME, RECORD_DATA, TARGET_DATABASE, PRIORITY, STATUS)
  VALUES ('insert', 'MEDICINE', v_json, 'DB-CBE', 1, 'pending');

  INSERT INTO REPLICATION_QUEUE (OPERATION, TABLE_NAME, RECORD_DATA, TARGET_DATABASE, PRIORITY, STATUS)
  VALUES ('insert', 'MEDICINE', v_json, 'DB-CHN', 1, 'pending');

  INSERT INTO REPLICATION_QUEUE (OPERATION, TABLE_NAME, RECORD_DATA, TARGET_DATABASE, PRIORITY, STATUS)
  VALUES ('insert', 'MEDICINE', v_json, 'DB-MDU', 1, 'pending');
END;
/

-- Trigger for UPDATE - Add to replication queue
CREATE OR REPLACE TRIGGER TRG_MEDICINE_REPL_UPDATE
AFTER UPDATE ON MEDICINE
FOR EACH ROW
DECLARE
  v_json CLOB;
BEGIN
  -- Create JSON representation of the record
  v_json := '{"id":' || :NEW.MEDICINE_ID ||
              ',"code":"' || :NEW.MEDICINE_CODE ||
              '","name":"' || :NEW.MEDICINE_NAME ||
              '","genericName":"' || :NEW.GENERIC_NAME ||
              '","unitPrice":' || :NEW.UNIT_PRICE ||
              ',"version":' || :NEW.VERSION || '}';

  -- Add to replication queue for all branch databases
  INSERT INTO REPLICATION_QUEUE (OPERATION, TABLE_NAME, RECORD_DATA, TARGET_DATABASE, PRIORITY, STATUS)
  VALUES ('update', 'MEDICINE', v_json, 'DB-CBE', 2, 'pending');

  INSERT INTO REPLICATION_QUEUE (OPERATION, TABLE_NAME, RECORD_DATA, TARGET_DATABASE, PRIORITY, STATUS)
  VALUES ('update', 'MEDICINE', v_json, 'DB-CHN', 2, 'pending');

  INSERT INTO REPLICATION_QUEUE (OPERATION, TABLE_NAME, RECORD_DATA, TARGET_DATABASE, PRIORITY, STATUS)
  VALUES ('update', 'MEDICINE', v_json, 'DB-MDU', 2, 'pending');
END;
/

-- Trigger for DELETE - Add to replication queue
CREATE OR REPLACE TRIGGER TRG_MEDICINE_REPL_DELETE
BEFORE DELETE ON MEDICINE
FOR EACH ROW
DECLARE
  v_json CLOB;
BEGIN
  -- Create JSON representation of the record to be deleted
  v_json := '{"id":' || :OLD.MEDICINE_ID ||
              ',"code":"' || :OLD.MEDICINE_CODE ||
              '","name":"' || :OLD.MEDICINE_NAME || '}';

  -- Add to replication queue for all branch databases
  INSERT INTO REPLICATION_QUEUE (OPERATION, TABLE_NAME, RECORD_DATA, TARGET_DATABASE, PRIORITY, STATUS)
  VALUES ('delete', 'MEDICINE', v_json, 'DB-CBE', 3, 'pending');

  INSERT INTO REPLICATION_QUEUE (OPERATION, TABLE_NAME, RECORD_DATA, TARGET_DATABASE, PRIORITY, STATUS)
  VALUES ('delete', 'MEDICINE', v_json, 'DB-CHN', 3, 'pending');

  INSERT INTO REPLICATION_QUEUE (OPERATION, TABLE_NAME, RECORD_DATA, TARGET_DATABASE, PRIORITY, STATUS)
  VALUES ('delete', 'MEDICINE', v_json, 'DB-MDU', 3, 'pending');
END;
/

-- =====================================================
-- Replication Procedure
-- =====================================================

CREATE OR REPLACE PROCEDURE PROCESS_REPLICATION_QUEUE
AS
  CURSOR c_queue IS
    SELECT QUEUE_ID, OPERATION, TABLE_NAME, RECORD_DATA, TARGET_DATABASE
    FROM REPLICATION_QUEUE
    WHERE STATUS = 'pending'
    ORDER BY PRIORITY, CREATED_AT
    FOR UPDATE NOWAIT;

  v_medicine_id NUMBER;
  v_medicine_code VARCHAR2(20);
  v_medicine_name VARCHAR2(100);
  v_generic_name VARCHAR2(100);
  v_unit_price NUMBER;
  v_version NUMBER;
  v_count NUMBER;
BEGIN
  FOR r_queue IN c_queue LOOP
    BEGIN
      -- Parse JSON (simplified for Oracle 11g)
      -- In production, use a proper JSON parser

      -- Extract values from JSON string
      v_medicine_id := TO_NUMBER(REGEXP_SUBSTR(r_queue.RECORD_DATA, '"id":(\d+)', 1, 1, NULL, 1));
      v_medicine_code := REGEXP_SUBSTR(r_queue.RECORD_DATA, '"code":"([^"]+)"', 1, 1, NULL, 1);
      v_medicine_name := REGEXP_SUBSTR(r_queue.RECORD_DATA, '"name":"([^"]+)"', 1, 1, NULL, 1);
      v_generic_name := REGEXP_SUBSTR(r_queue.RECORD_DATA, '"genericName":"([^"]+)"', 1, 1, NULL, 1);
      v_unit_price := TO_NUMBER(REGEXP_SUBSTR(r_queue.RECORD_DATA, '"unitPrice":([\d.]+)', 1, 1, NULL, 1));
      v_version := TO_NUMBER(REGEXP_SUBSTR(r_queue.RECORD_DATA, '"version":(\d+)', 1, 1, NULL, 1));

      -- Log replication attempt
      INSERT INTO REPLICATION_LOG (TABLE_NAME, OPERATION, RECORD_ID, SOURCE_DATABASE, TARGET_DATABASE, STATUS, TIMESTAMP)
      VALUES (r_queue.TABLE_NAME, r_queue.OPERATION, v_medicine_id, 'DB-CENTRAL', r_queue.TARGET_DATABASE, 'pending', SYSDATE);

      -- Process based on operation type
      IF r_queue.OPERATION = 'insert' THEN
        -- Check if record already exists
        SELECT COUNT(*) INTO v_count FROM MEDICINE WHERE MEDICINE_ID = v_medicine_id;

        IF v_count = 0 THEN
          INSERT INTO MEDICINE (MEDICINE_ID, MEDICINE_CODE, MEDICINE_NAME, GENERIC_NAME, UNIT_PRICE, VERSION)
          VALUES (v_medicine_id, v_medicine_code, v_medicine_name, v_generic_name, v_unit_price, v_version);

          UPDATE REPLICATION_LOG SET STATUS = 'success' WHERE LOG_ID = (SELECT MAX(LOG_ID) FROM REPLICATION_LOG);
        ELSE
          UPDATE REPLICATION_LOG SET STATUS = 'failed', ERROR_MESSAGE = 'Record already exists' WHERE LOG_ID = (SELECT MAX(LOG_ID) FROM REPLICATION_LOG);
        END IF;

      ELSIF r_queue.OPERATION = 'update' THEN
        -- Check version for conflict detection
        SELECT COUNT(*) INTO v_count FROM MEDICINE WHERE MEDICINE_ID = v_medicine_id;

        IF v_count > 0 THEN
          -- Check for version conflict
          SELECT VERSION INTO v_count FROM MEDICINE WHERE MEDICINE_ID = v_medicine_id;

          IF v_count < v_version THEN
            UPDATE MEDICINE
            SET MEDICINE_CODE = v_medicine_code,
                MEDICINE_NAME = v_medicine_name,
                GENERIC_NAME = v_generic_name,
                UNIT_PRICE = v_unit_price,
                VERSION = v_version,
                UPDATED_DATE = SYSDATE
            WHERE MEDICINE_ID = v_medicine_id;

            UPDATE REPLICATION_LOG SET STATUS = 'success' WHERE LOG_ID = (SELECT MAX(LOG_ID) FROM REPLICATION_LOG);
          ELSE
            -- Version conflict detected
            INSERT INTO REPLICATION_CONFLICT (TABLE_NAME, RECORD_ID, CONFLICT_TYPE, SOURCE_DATA, TARGET_DATA, DETECTED_AT, STATUS)
            VALUES ('MEDICINE', v_medicine_id, 'version', r_queue.RECORD_DATA, 'version_conflict', SYSDATE, 'unresolved');

            UPDATE REPLICATION_LOG SET STATUS = 'failed', ERROR_MESSAGE = 'Version conflict' WHERE LOG_ID = (SELECT MAX(LOG_ID) FROM REPLICATION_LOG);
          END IF;
        ELSE
          UPDATE REPLICATION_LOG SET STATUS = 'failed', ERROR_MESSAGE = 'Record not found' WHERE LOG_ID = (SELECT MAX(LOG_ID) FROM REPLICATION_LOG);
        END IF;

      ELSIF r_queue.OPERATION = 'delete' THEN
        DELETE FROM MEDICINE WHERE MEDICINE_ID = v_medicine_id;

        UPDATE REPLICATION_LOG SET STATUS = 'success' WHERE LOG_ID = (SELECT MAX(LOG_ID) FROM REPLICATION_LOG);
      END IF;

      -- Mark queue item as completed
      UPDATE REPLICATION_QUEUE
      SET STATUS = 'completed',
          PROCESSED_AT = SYSDATE
      WHERE QUEUE_ID = r_queue.QUEUE_ID;

    EXCEPTION
      WHEN OTHERS THEN
        -- Log error and increment retry count
        UPDATE REPLICATION_QUEUE
        SET RETRY_COUNT = RETRY_COUNT + 1,
            STATUS = CASE WHEN RETRY_COUNT >= 3 THEN 'failed' ELSE 'pending' END
        WHERE QUEUE_ID = r_queue.QUEUE_ID;

        UPDATE REPLICATION_LOG
        SET STATUS = 'failed',
            ERROR_MESSAGE = SQLERRM
        WHERE LOG_ID = (SELECT MAX(LOG_ID) FROM REPLICATION_LOG);
    END;
  END LOOP;

  COMMIT;
END;
/

-- =====================================================
-- Manual Sync Command
-- =====================================================

-- Execute replication
BEGIN
  PROCESS_REPLICATION_QUEUE;
END;
/

COMMIT;
