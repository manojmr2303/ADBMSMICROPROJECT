-- =====================================================
-- Seed Data for MediBranch
-- Oracle Database 11g XE Compatible
-- =====================================================

-- Insert Branches
INSERT INTO BRANCH (BRANCH_ID, BRANCH_CODE, BRANCH_NAME, ADDRESS, CITY, STATE, POSTAL_CODE, PHONE, EMAIL, MANAGER_NAME, DATABASE_SITE_ID, CONNECTION_STATUS, STATUS) VALUES
(1, 'MB-CBE', 'MediBranch Coimbatore', '123 Gandhipuram Main Road', 'Coimbatore', 'Tamil Nadu', '641012', '+91-9876543210', 'coimbatore@medibranch.com', 'Rajesh Kumar', 'DB-CBE', 'online', 'active'),
(2, 'MB-CHN', 'MediBranch Chennai', '456 Anna Nagar East', 'Chennai', 'Tamil Nadu', '600040', '+91-9876543211', 'chennai@medibranch.com', 'Priya Sharma', 'DB-CHN', 'online', 'active'),
(3, 'MB-MDU', 'MediBranch Madurai', '789 KK Nagar Main Road', 'Madurai', 'Tamil Nadu', '625020', '+91-9876543212', 'madurai@medibranch.com', 'Suresh Babu', 'DB-MDU', 'online', 'active');

-- Insert Medicines
INSERT INTO MEDICINE (MEDICINE_ID, MEDICINE_CODE, MEDICINE_NAME, GENERIC_NAME, CATEGORY, MANUFACTURER, DOSAGE, STRENGTH, FORM, UNIT_PRICE, BARCODE, PRESCRIPTION_REQUIRED, EXPIRY_DATE, STATUS) VALUES
(1, 'MED-001', 'Paracetamol 500mg', 'Paracetamol', 'Analgesic', 'Sun Pharma', '500mg', '500mg', 'Tablet', 25.50, '8901234567890', 'N', TO_DATE('2025-12-31', 'YYYY-MM-DD'), 'active'),
(2, 'MED-002', 'Amoxicillin 250mg', 'Amoxicillin', 'Antibiotic', 'Cipla', '250mg', '250mg', 'Capsule', 85.00, '8901234567891', 'Y', TO_DATE('2025-06-30', 'YYYY-MM-DD'), 'active'),
(3, 'MED-003', 'Omeprazole 20mg', 'Omeprazole', 'Antacid', 'Dr. Reddy''s', '20mg', '20mg', 'Capsule', 45.00, '8901234567892', 'N', TO_DATE('2025-09-15', 'YYYY-MM-DD'), 'active'),
(4, 'MED-004', 'Metformin 500mg', 'Metformin', 'Antidiabetic', 'Lupin', '500mg', '500mg', 'Tablet', 35.00, '8901234567893', 'Y', TO_DATE('2025-08-20', 'YYYY-MM-DD'), 'active'),
(5, 'MED-005', 'Cetirizine 10mg', 'Cetirizine', 'Antihistamine', 'Zydus', '10mg', '10mg', 'Tablet', 22.00, '8901234567894', 'N', TO_DATE('2025-10-10', 'YYYY-MM-DD'), 'active'),
(6, 'MED-006', 'Atorvastatin 10mg', 'Atorvastatin', 'Statin', 'Pfizer', '10mg', '10mg', 'Tablet', 120.00, '8901234567895', 'Y', TO_DATE('2025-07-25', 'YYYY-MM-DD'), 'active'),
(7, 'MED-007', 'Azithromycin 500mg', 'Azithromycin', 'Antibiotic', 'Abbott', '500mg', '500mg', 'Tablet', 95.00, '8901234567896', 'Y', TO_DATE('2025-05-15', 'YYYY-MM-DD'), 'active'),
(8, 'MED-008', 'Ibuprofen 400mg', 'Ibuprofen', 'Analgesic', 'Biocon', '400mg', '400mg', 'Tablet', 18.00, '8901234567897', 'N', TO_DATE('2025-11-30', 'YYYY-MM-DD'), 'active');

-- Insert Suppliers
INSERT INTO SUPPLIER (SUPPLIER_ID, SUPPLIER_NAME, CONTACT_PERSON, PHONE, EMAIL, ADDRESS, CITY, STATE, POSTAL_CODE, STATUS) VALUES
(1, 'Pharma Distribution Co.', 'Venkat Raman', '+91-9876543220', 'venkat@pharmadist.com', '100 Industrial Estate', 'Chennai', 'Tamil Nadu', '600001', 'active'),
(2, 'MediSupply India', 'Anita Desai', '+91-9876543221', 'anita@medisupply.in', '200 Trade Center', 'Mumbai', 'Maharashtra', '400001', 'active'),
(3, 'HealthCare Logistics', 'Mohammed Ali', '+91-9876543222', 'mohammed@healthcarelog.com', '300 Logistics Park', 'Bangalore', 'Karnataka', '560001', 'active');

-- Insert Customers
INSERT INTO CUSTOMER (CUSTOMER_ID, FULL_NAME, PHONE, EMAIL, ADDRESS, DATE_OF_REGISTRATION, STATUS) VALUES
(1, 'Suresh Kumar', '+91-9876543300', 'suresh.kumar@email.com', '45 Gandhi Street, Coimbatore', TO_DATE('2024-01-20', 'YYYY-MM-DD'), 'active'),
(2, 'Lakshmi Devi', '+91-9876543301', 'lakshmi.devi@email.com', '78 Nehru Road, Chennai', TO_DATE('2024-02-15', 'YYYY-MM-DD'), 'active'),
(3, 'Ramesh Gupta', '+91-9876543302', 'ramesh.gupta@email.com', '12 Tagore Nagar, Madurai', TO_DATE('2024-03-05', 'YYYY-MM-DD'), 'active'),
(4, 'Anita Sharma', '+91-9876543303', 'anita.sharma@email.com', '56 Patel Street, Coimbatore', TO_DATE('2024-04-10', 'YYYY-MM-DD'), 'active'),
(5, 'Karthik Rajan', '+91-9876543304', 'karthik.rajan@email.com', '90 Ashok Road, Chennai', TO_DATE('2024-05-20', 'YYYY-MM-DD'), 'active');

-- Insert Employees
INSERT INTO EMPLOYEE (EMPLOYEE_ID, EMPLOYEE_NAME, BRANCH_ID, ROLE, PHONE, EMAIL, JOINING_DATE, EMPLOYMENT_STATUS) VALUES
(1, 'Rajesh Kumar', 1, 'Branch Manager', '+91-9876543400', 'rajesh.kumar@medibranch.com', TO_DATE('2024-01-10', 'YYYY-MM-DD'), 'active'),
(2, 'Priya Sharma', 2, 'Branch Manager', '+91-9876543401', 'priya.sharma@medibranch.com', TO_DATE('2024-02-15', 'YYYY-MM-DD'), 'active'),
(3, 'Suresh Babu', 3, 'Branch Manager', '+91-9876543402', 'suresh.babu@medibranch.com', TO_DATE('2024-03-05', 'YYYY-MM-DD'), 'active'),
(4, 'Anand Krishnan', 1, 'Pharmacist', '+91-9876543403', 'anand.krishnan@medibranch.com', TO_DATE('2024-01-20', 'YYYY-MM-DD'), 'active'),
(5, 'Meena Devi', 2, 'Cashier', '+91-9876543404', 'meena.devi@medibranch.com', TO_DATE('2024-02-25', 'YYYY-MM-DD'), 'active'),
(6, 'Kumaravel', 3, 'Inventory Staff', '+91-9876543405', 'kumaravel@medibranch.com', TO_DATE('2024-03-15', 'YYYY-MM-DD'), 'active');

-- Insert Branch Stock
INSERT INTO BRANCH_STOCK (STOCK_ID, BRANCH_ID, MEDICINE_ID, AVAILABLE_QUANTITY, RESERVED_QUANTITY, REORDER_LEVEL, BATCH_NUMBER, BATCH_EXPIRY_DATE, STOCK_STATUS) VALUES
(1, 1, 1, 500, 50, 100, 'B001', TO_DATE('2025-12-31', 'YYYY-MM-DD'), 'in-stock'),
(2, 1, 2, 80, 20, 50, 'B002', TO_DATE('2025-06-30', 'YYYY-MM-DD'), 'in-stock'),
(3, 1, 3, 200, 30, 80, 'B003', TO_DATE('2025-09-15', 'YYYY-MM-DD'), 'in-stock'),
(4, 1, 4, 45, 10, 50, 'B004', TO_DATE('2025-08-20', 'YYYY-MM-DD'), 'low-stock'),
(5, 2, 1, 350, 40, 100, 'B005', TO_DATE('2025-12-31', 'YYYY-MM-DD'), 'in-stock'),
(6, 2, 2, 120, 25, 50, 'B006', TO_DATE('2025-06-30', 'YYYY-MM-DD'), 'in-stock'),
(7, 2, 5, 15, 5, 30, 'B007', TO_DATE('2025-10-10', 'YYYY-MM-DD'), 'low-stock'),
(8, 3, 1, 280, 35, 100, 'B008', TO_DATE('2025-12-31', 'YYYY-MM-DD'), 'in-stock'),
(9, 3, 3, 180, 25, 80, 'B009', TO_DATE('2025-09-15', 'YYYY-MM-DD'), 'in-stock'),
(10, 3, 6, 90, 15, 40, 'B010', TO_DATE('2025-07-25', 'YYYY-MM-DD'), 'in-stock');

-- Insert Purchases
INSERT INTO PURCHASE (PURCHASE_ID, BRANCH_ID, SUPPLIER_ID, PURCHASE_DATE, EXPECTED_DELIVERY_DATE, TOTAL_AMOUNT, STATUS) VALUES
(1, 1, 1, TO_DATE('2024-11-20', 'YYYY-MM-DD'), TO_DATE('2024-11-25', 'YYYY-MM-DD'), 15000, 'received'),
(2, 2, 2, TO_DATE('2024-11-22', 'YYYY-MM-DD'), TO_DATE('2024-11-27', 'YYYY-MM-DD'), 22000, 'pending'),
(3, 3, 3, TO_DATE('2024-11-23', 'YYYY-MM-DD'), TO_DATE('2024-11-28', 'YYYY-MM-DD'), 18500, 'pending');

-- Insert Purchase Details
INSERT INTO PURCHASE_DETAIL (DETAIL_ID, PURCHASE_ID, MEDICINE_ID, QUANTITY, UNIT_COST, SUBTOTAL, BATCH_NUMBER, EXPIRY_DATE) VALUES
(1, 1, 1, 200, 25.50, 5100, 'B001', TO_DATE('2025-12-31', 'YYYY-MM-DD')),
(2, 1, 2, 50, 85.00, 4250, 'B002', TO_DATE('2025-06-30', 'YYYY-MM-DD')),
(3, 1, 3, 120, 45.00, 5400, 'B003', TO_DATE('2025-09-15', 'YYYY-MM-DD'));

-- Insert Sales
INSERT INTO SALES (SALE_ID, BRANCH_ID, CUSTOMER_ID, EMPLOYEE_ID, SALE_DATE, TOTAL_AMOUNT, DISCOUNT, TAX, FINAL_AMOUNT, STATUS) VALUES
(1, 1, 1, 4, TO_DATE('2024-11-25', 'YYYY-MM-DD'), 255, 25, 23, 253, 'completed'),
(2, 2, 2, 5, TO_DATE('2024-11-25', 'YYYY-MM-DD'), 340, 34, 30.6, 336.6, 'completed'),
(3, 3, 3, 6, TO_DATE('2024-11-25', 'YYYY-MM-DD'), 180, 18, 16.2, 178.2, 'completed'),
(4, 1, 4, 4, TO_DATE('2024-11-24', 'YYYY-MM-DD'), 425, 42, 38.25, 421.25, 'completed'),
(5, 2, 5, 5, TO_DATE('2024-11-24', 'YYYY-MM-DD'), 290, 29, 26.1, 287.1, 'completed');

-- Insert Sale Details
INSERT INTO SALE_DETAIL (DETAIL_ID, SALE_ID, MEDICINE_ID, BATCH_ID, QUANTITY, UNIT_PRICE, DISCOUNT, SUBTOTAL) VALUES
(1, 1, 1, 'B001', 10, 25.50, 2.55, 229.5),
(2, 2, 1, 'B005', 12, 25.50, 3.06, 275.4),
(3, 3, 1, 'B008', 8, 25.50, 2.04, 183.6),
(4, 4, 2, 'B002', 5, 85.00, 4.25, 400.75),
(5, 5, 3, 'B006', 6, 45.00, 2.70, 261.3);

-- Insert Payments
INSERT INTO PAYMENT (PAYMENT_ID, SALE_ID, PAYMENT_METHOD, AMOUNT, PAYMENT_DATE, STATUS, TRANSACTION_REFERENCE) VALUES
(1, 1, 'Cash', 253, TO_DATE('2024-11-25', 'YYYY-MM-DD'), 'completed', 'TXN-001'),
(2, 2, 'Card', 336.6, TO_DATE('2024-11-25', 'YYYY-MM-DD'), 'completed', 'TXN-002'),
(3, 3, 'UPI', 178.2, TO_DATE('2024-11-25', 'YYYY-MM-DD'), 'completed', 'TXN-003');

-- Insert Database Sites
INSERT INTO DATABASE_SITE (SITE_ID, SITE_NAME, SITE_TYPE, CONNECTION_STATUS, LAST_HEALTH_CHECK, RESPONSE_TIME, FAILED_REQUEST_COUNT, AVAILABILITY_PERCENTAGE) VALUES
('DB-CENTRAL', 'Central Database', 'central', 'online', TO_DATE('2024-11-26 09:00:00', 'YYYY-MM-DD HH24:MI:SS'), 45, 0, 99.8),
('DB-CBE', 'Coimbatore Branch Database', 'branch', 'online', TO_DATE('2024-11-26 09:00:00', 'YYYY-MM-DD HH24:MI:SS'), 52, 1, 99.5),
('DB-CHN', 'Chennai Branch Database', 'branch', 'online', TO_DATE('2024-11-26 09:00:00', 'YYYY-MM-DD HH24:MI:SS'), 48, 0, 99.9),
('DB-MDU', 'Madurai Branch Database', 'branch', 'online', TO_DATE('2024-11-26 09:00:00', 'YYYY-MM-DD HH24:MI:SS'), 55, 2, 99.2);

-- Insert Fragment Metadata
INSERT INTO FRAGMENT_METADATA (FRAGMENT_ID, FRAGMENT_NAME, SOURCE_TABLE, FRAGMENTATION_CONDITION, ALLOCATED_DATABASE, RECORD_COUNT, LAST_SYNC_TIME, STATUS) VALUES
(1, 'SALES_CBE', 'SALES', 'BRANCH_ID = 1', 'DB-CBE', 1250, TO_DATE('2024-11-26 08:30:00', 'YYYY-MM-DD HH24:MI:SS'), 'active'),
(2, 'SALES_CHN', 'SALES', 'BRANCH_ID = 2', 'DB-CHN', 1580, TO_DATE('2024-11-26 08:30:00', 'YYYY-MM-DD HH24:MI:SS'), 'active'),
(3, 'SALES_MDU', 'SALES', 'BRANCH_ID = 3', 'DB-MDU', 980, TO_DATE('2024-11-26 08:30:00', 'YYYY-MM-DD HH24:MI:SS'), 'active'),
(4, 'STOCK_CBE', 'BRANCH_STOCK', 'BRANCH_ID = 1', 'DB-CBE', 320, TO_DATE('2024-11-26 08:30:00', 'YYYY-MM-DD HH24:MI:SS'), 'active'),
(5, 'STOCK_CHN', 'BRANCH_STOCK', 'BRANCH_ID = 2', 'DB-CHN', 285, TO_DATE('2024-11-26 08:30:00', 'YYYY-MM-DD HH24:MI:SS'), 'active'),
(6, 'STOCK_MDU', 'BRANCH_STOCK', 'BRANCH_ID = 3', 'DB-MDU', 275, TO_DATE('2024-11-26 08:30:00', 'YYYY-MM-DD HH24:MI:SS'), 'active');

-- Insert Replication Logs
INSERT INTO REPLICATION_LOG (LOG_ID, TABLE_NAME, OPERATION, RECORD_ID, SOURCE_DATABASE, TARGET_DATABASE, STATUS, TIMESTAMP) VALUES
(1, 'MEDICINE', 'update', 1, 'DB-CENTRAL', 'DB-CBE', 'success', TO_DATE('2024-11-26 08:30:00', 'YYYY-MM-DD HH24:MI:SS')),
(2, 'MEDICINE', 'update', 1, 'DB-CENTRAL', 'DB-CHN', 'success', TO_DATE('2024-11-26 08:30:00', 'YYYY-MM-DD HH24:MI:SS')),
(3, 'MEDICINE', 'update', 1, 'DB-CENTRAL', 'DB-MDU', 'success', TO_DATE('2024-11-26 08:30:00', 'YYYY-MM-DD HH24:MI:SS')),
(4, 'MEDICINE', 'insert', 8, 'DB-CENTRAL', 'DB-CBE', 'pending', TO_DATE('2024-11-26 09:15:00', 'YYYY-MM-DD HH24:MI:SS')),
(5, 'MEDICINE', 'insert', 8, 'DB-CENTRAL', 'DB-CHN', 'failed', TO_DATE('2024-11-26 09:15:00', 'YYYY-MM-DD HH24:MI:SS'));

UPDATE REPLICATION_LOG SET ERROR_MESSAGE = 'Connection timeout' WHERE LOG_ID = 5;

-- Insert Replication Queue
INSERT INTO REPLICATION_QUEUE (QUEUE_ID, OPERATION, TABLE_NAME, RECORD_DATA, TARGET_DATABASE, PRIORITY, STATUS, CREATED_AT, RETRY_COUNT) VALUES
(1, 'insert', 'MEDICINE', '{"id": 8, "name": "Ibuprofen 400mg"}', 'DB-CBE', 1, 'pending', TO_DATE('2024-11-26 09:15:00', 'YYYY-MM-DD HH24:MI:SS'), 0),
(2, 'insert', 'MEDICINE', '{"id": 8, "name": "Ibuprofen 400mg"}', 'DB-CHN', 1, 'failed', TO_DATE('2024-11-26 09:15:00', 'YYYY-MM-DD HH24:MI:SS'), 3),
(3, 'update', 'MEDICINE', '{"id": 2, "unitPrice": 90}', 'DB-MDU', 2, 'pending', TO_DATE('2024-11-26 09:20:00', 'YYYY-MM-DD HH24:MI:SS'), 0);

UPDATE REPLICATION_QUEUE SET PROCESSED_AT = TO_DATE('2024-11-26 09:16:00', 'YYYY-MM-DD HH24:MI:SS') WHERE QUEUE_ID = 2;

-- Insert Replication Conflict
INSERT INTO REPLICATION_CONFLICT (CONFLICT_ID, TABLE_NAME, RECORD_ID, CONFLICT_TYPE, SOURCE_DATA, TARGET_DATA, DETECTED_AT, STATUS) VALUES
(1, 'MEDICINE', 2, 'version', '{"version": 2, "unitPrice": 85}', '{"version": 3, "unitPrice": 90}', TO_DATE('2024-11-26 08:45:00', 'YYYY-MM-DD HH24:MI:SS'), 'unresolved');

-- Insert Distributed Query Logs
INSERT INTO DISTRIBUTED_QUERY_LOG (LOG_ID, QUERY_NAME, QUERY_TYPE, DATABASE_SITES_ACCESSED, RECORDS_RETRIEVED, EXECUTION_TIME, STATUS, TIMESTAMP) VALUES
(1, 'Total Sales Across Branches', 'aggregate', 'DB-CBE,DB-CHN,DB-MDU', 3810, 245, 'success', TO_DATE('2024-11-26 09:00:00', 'YYYY-MM-DD HH24:MI:SS')),
(2, 'Medicine Availability Check', 'lookup', 'DB-CBE,DB-CHN,DB-MDU', 3, 120, 'success', TO_DATE('2024-11-26 09:05:00', 'YYYY-MM-DD HH24:MI:SS')),
(3, 'Branch-wise Customer Count', 'aggregate', 'DB-CBE,DB-CHN,DB-MDU', 3, 180, 'success', TO_DATE('2024-11-26 09:10:00', 'YYYY-MM-DD HH24:MI:SS'));

-- Insert Database Health Logs
INSERT INTO DATABASE_HEALTH_LOG (LOG_ID, DATABASE_SITE, STATUS, RESPONSE_TIME, ERROR_COUNT, TIMESTAMP) VALUES
(1, 'DB-CENTRAL', 'online', 45, 0, TO_DATE('2024-11-26 09:00:00', 'YYYY-MM-DD HH24:MI:SS')),
(2, 'DB-CBE', 'online', 52, 0, TO_DATE('2024-11-26 09:00:00', 'YYYY-MM-DD HH24:MI:SS')),
(3, 'DB-CHN', 'online', 48, 0, TO_DATE('2024-11-26 09:00:00', 'YYYY-MM-DD HH24:MI:SS')),
(4, 'DB-MDU', 'online', 55, 0, TO_DATE('2024-11-26 09:00:00', 'YYYY-MM-DD HH24:MI:SS'));

-- Insert App Users (default admin)
INSERT INTO APP_USER (USER_ID, USERNAME, PASSWORD_HASH, EMAIL, FULL_NAME, BRANCH_ID, STATUS) VALUES
(1, 'admin', '$2b$10$rKzJz8x8x8x8x8x8x8x8x8x8x8x8x8x8x8x8x8x8x8x8x8x8x8x8x8', 'admin@medibranch.com', 'System Administrator', NULL, 'active');

-- Insert Roles
INSERT INTO ROLE (ROLE_ID, ROLE_NAME, DESCRIPTION) VALUES
(1, 'Administrator', 'Full system access'),
(2, 'Branch Manager', 'Branch-level management'),
(3, 'Pharmacist', 'Pharmacy operations'),
(4, 'Cashier', 'Sales and billing'),
(5, 'Inventory Staff', 'Stock management');

-- Insert User Roles
INSERT INTO USER_ROLE (USER_ID, ROLE_ID) VALUES
(1, 1);

-- Insert Benchmark Runs
INSERT INTO BENCHMARK_RUN (RUN_ID, CONFIGURATION, DATASET_SIZE, RUN_DATE, TOTAL_QUERIES, AVERAGE_RESPONSE_TIME, MIN_RESPONSE_TIME, MAX_RESPONSE_TIME, THROUGHPUT, AVAILABILITY_PERCENTAGE, CONSISTENCY_PERCENTAGE, REPLICATION_LAG) VALUES
(1, 'centralized', 10000, TO_DATE('2024-11-25', 'YYYY-MM-DD'), 100, 320, 150, 850, 312, 99.5, 100, 0),
(2, 'fragmented', 10000, TO_DATE('2024-11-25', 'YYYY-MM-DD'), 100, 185, 80, 420, 540, 98.5, 100, 0),
(3, 'fragmented-replicated', 10000, TO_DATE('2024-11-25', 'YYYY-MM-DD'), 100, 95, 45, 280, 1052, 99.8, 99.5, 45);

COMMIT;
