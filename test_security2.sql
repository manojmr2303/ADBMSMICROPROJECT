-- Test Branch Security
-- Test 1: Central user should see all data
CONNECT medibranch_central/Central123@localhost:1521/xe
SELECT 'Central User - Sales Count:' as test_type, COUNT(*) as count FROM MEDIBRANCH.SALES;

-- Test 2: CBE user should see only CBE data
CONNECT medibranch_cbe/Cbe123@localhost:1521/xe
SELECT 'CBE User - Sales Count:' as test_type, COUNT(*) as count FROM MEDIBRANCH.SALES;

-- Test 3: CHN user should see only CHN data
CONNECT medibranch_chn/Chn123@localhost:1521/xe
SELECT 'CHN User - Sales Count:' as test_type, COUNT(*) as count FROM MEDIBRANCH.SALES;

-- Test 4: MDU user should see only MDU data
CONNECT medibranch_mdu/Mdu123@localhost:1521/xe
SELECT 'MDU User - Sales Count:' as test_type, COUNT(*) as count FROM MEDIBRANCH.SALES;
