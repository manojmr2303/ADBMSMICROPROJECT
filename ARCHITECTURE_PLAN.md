# Centralized Database Architecture with Branch Isolation

## 🎯 Architecture Overview

```
┌─────────────────────────────────────────────────────┐
│         CENTRAL DATABASE (Head Office)               │
│  ✅ Access: ALL branches data (A-Z)                 │
│  ✅ Read/Write: All tables, all branches             │
│  ✅ Master Data: Medicines, Suppliers, Customers     │
│  ✅ Operations: Add/Update/Delete any branch data   │
└─────────────────────────────────────────────────────┘
                      │
         ┌────────────┼────────────┐
         │ Replication│
         ▼            ▼            ▼
┌──────────────┐ ┌──────────┐ ┌──────────┐
│ DB-CBE       │ │DB-CHN    │ │DB-MDU    │
│ (Coimbatore) │ │(Chennai) │ │(Madurai) │
│              │ │          │ │          │
│ ✅ Access:   │ │✅ Access:│ │✅ Access:│
│   Only CBE   │ │  Only CHN│ │  Only MDU│
│              │ │          │ │          │
│ ❌ Cannot:   │ │❌ Cannot:│ │❌ Cannot:│
│   Access CHN │ │  Access  │ │  Access  │
│   or MDU    │ │  CBE/MDU │ │  CBE/CHN │
└──────────────┘ └──────────┘ └──────────┘
```

## 📋 Database Tables Structure

### Central Database (All Data)
- All tables with BRANCH_ID column
- No filtering - can see all branches

### Branch Databases (Isolated Data)
- Same table structure
- BUT: Only their BRANCH_ID data
- Cannot query other branches

## 🔐 Security Implementation

### Option 1: Row-Level Security (RLS) - RECOMMENDED
- Oracle Virtual Private Database (VPD)
- Automatic filtering based on branch user
- Branch user can only see their rows

### Option 2: Separate Users per Branch
- Central user: medibranch (full access)
- Branch users: medibranch_cbe, medibranch_chn, medibranch_mdu
- Each user restricted to their branch data

## 🛠️ Implementation Approach

### Step 1: Create Branch-Specific Users
```sql
-- Central User (Full Access)
CREATE USER medibranch_central IDENTIFIED BY Central@123;

-- Branch Users (Restricted Access)
CREATE USER medibranch_cbe IDENTIFIED BY Cbe@123;
CREATE USER medibranch_chn IDENTIFIED BY Chn@123;
CREATE USER medibranch_mdu IDENTIFIED BY Mdu@123;
```

### Step 2: Grant Permissions
```sql
-- Central User: Full access
GRANT ALL PRIVILEGES TO medibranch_central;

-- Branch Users: Read-only or Read-Write for their branch only
-- Implemented via VPD policies
```

### Step 3: Row-Level Security Policies
```sql
-- Create policy function
CREATE OR REPLACE FUNCTION branch_security_func (
  p_schema IN VARCHAR2,
  p_object IN VARCHAR2
) RETURN VARCHAR2 IS
  v_branch_id NUMBER;
BEGIN
  -- Get branch ID from current user
  IF USER = 'MEDIBRANCH_CBE' THEN
    v_branch_id := 1;
  ELSIF USER = 'MEDIBRANCH_CHN' THEN
    v_branch_id := 2;
  ELSIF USER = 'MEDIBRANCH_MDU' THEN
    v_branch_id := 3;
  ELSE
    -- Central user - no restriction
    RETURN NULL;
  END IF;

  RETURN 'BRANCH_ID = ' || v_branch_id;
END branch_security_func;
/

-- Apply policy to tables
BEGIN
  DBMS_RLS.ADD_POLICY(
    object_schema => 'MEDIBRANCH',
    object_name => 'SALES',
    policy_name => 'BRANCH_SALES_POLICY',
    function_schema => 'MEDIBRANCH',
    policy_function => 'BRANCH_SECURITY_FUNC',
    statement_types => 'SELECT, INSERT, UPDATE, DELETE'
  );
END;
/
```

## 📊 Backend Changes

### Update database connection config
- Central admin uses medibranch_central
- Branch login uses branch-specific user
- Based on user role, switch connection

### API Security
- Check user's branch access
- Branch users can only access their data
- Central users can access all data

## 🎨 Frontend Changes

### Login Flow
- Central Admin: admin / admin123 → Central DB
- Branch Manager: branch_cbe / password → Branch DB
- Show only accessible data

### UI Display
- Branch users: See only their branch data
- Central users: See all branches with filter option
