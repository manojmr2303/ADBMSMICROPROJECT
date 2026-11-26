# 🏢 Branch Isolation Implementation Guide

## 🎯 உங்களுக்கு வேண்டிய System:

```
┌─────────────────────────────────────────┐
│    CENTRAL DATABASE (Head Office)       │
│                                          │
│  ✅ Can access ALL branches data        │
│  ✅ Can update ANY branch                │
│  ✅ Full control over everything        │
│                                          │
│  User: medibranch_central               │
│  Password: Central123                   │
└─────────────────────────────────────────┘
           │
           │
    ┌──────┴──────┬──────────┬──────────┐
    │             │          │          │
┌───▼────┐  ┌─────▼───┐ ┌───▼───┐ ┌───▼───┐
│CBE     │  │CHN      │ │MDU    │ │...    │
│Branch  │  │Branch   │ │Branch │ │Branch │
│        │  │         │ │       │ │       │
│✅ Only │  │✅ Only  │ │✅ Only│ │✅ Only│
│  CBE   │  │  CHN    │ │  MDU  │ │  its  │
│  data  │  │  data   │ │  data │ │  data │
│        │  │         │ │       │ │       │
│❌ Cannot│  │❌ Cannot│ │❌ Cannot│ │❌ Cannot│
│  see   │  │  see    │ │  see  │ │  see  │
│  CHN/  │  │  CBE/   │ │  CBE/ │ │  other│
│  MDU   │  │  MDU    │ │  CHN  │ │       │
└────────┘  └─────────┘ └───────┘ └───────┘
```

## 📋 இது எப்படி வேலை பண்றது?

### **Central Database (Head Office)**
- Username: `medibranch_central`
- Password: `Central123`
- Can see ALL branches data
- Can update ANY branch
- Full admin access

### **Branch Databases (Isolated)**
- Coimbatore Branch: `medibranch_cbe` / `Cbe123`
  - Can ONLY see Coimbatore data
  - CANNOT see Chennai or Madurai data

- Chennai Branch: `medibranch_chn` / `Chn123`
  - Can ONLY see Chennai data
  - CANNOT see Coimbatore or Madurai data

- Madurai Branch: `medibranch_mdu` / `Mdu123`
  - Can ONLY see Madurai data
  - CANNOT see Coimbatore or Chennai data

## 🔐 Security Mechanism

### **Row-Level Security (RLS)**
- Oracle Virtual Private Database (VPD) use பண்றோம்
- Each table-ல் BRANCH_ID column based filtering
- Branch user login பண்ணும்போது automatic-ஆ அவர் branch-ன் data தான் show ஆகுது
- Central user login பண்ணும்போது all data show ஆகுது

## 🛠️ Setup Steps

### **Step 1: Run SQL Script**
```bash
sqlplus system/manager@localhost:1521/xe @database\08_branch_security.sql
```

### **Step 2: Update Backend .env**
```env
# Central Admin (Head Office)
CENTRAL_DB_USER=medibranch_central
CENTRAL_DB_PASSWORD=Central123

# Branch Users
CBE_DB_USER=medibranch_cbe
CBE_DB_PASSWORD=Cbe123

CHN_DB_USER=medibranch_chn
CHN_DB_PASSWORD=Chn123

MDU_DB_USER=medibranch_mdu
MDU_DB_PASSWORD=Mdu123
```

### **Step 3: Update Backend Login Logic**
```typescript
// Based on user role, use appropriate database user
if (user.role === 'central_admin') {
  dbConfig.user = 'medibranch_central';
  dbConfig.password = 'Central123';
} else if (user.branchId === 1) {
  dbConfig.user = 'medibranch_cbe';
  dbConfig.password = 'Cbe123';
} else if (user.branchId === 2) {
  dbConfig.user = 'medibranch_chn';
  dbConfig.password = 'Chn123';
} else if (user.branchId === 3) {
  dbConfig.user = 'medibranch_mdu';
  dbConfig.password = 'Mdu123';
}
```

### **Step 4: Update Frontend Login**
- Add role selection in login page
- Central Admin login → Full access
- Branch Manager login → Branch-restricted access

## 📊 Data Access Example

### **Central Admin Login**
```sql
-- User: medibranch_central
-- Query: SELECT * FROM SALES;
-- Result: ALL branches sales (CBE + CHN + MDU)
```

### **Coimbatore Branch Login**
```sql
-- User: medibranch_cbe
-- Query: SELECT * FROM SALES;
-- Result: ONLY Coimbatore sales (BRANCH_ID = 1)
-- Other branches data automatically filtered by RLS
```

## ✅ Benefits

1. **Security**: Branch cannot see other branches data
2. **Data Privacy**: Each branch isolated
3. **Central Control**: Head office can see and control everything
4. **Scalability**: Easy to add new branches
5. **Compliance**: Meets data isolation requirements

## 🚀 Next Steps

1. Run the SQL script: `database\08_branch_security.sql`
2. I'll update backend code to support branch-specific users
3. I'll update frontend login to select role
4. Test with different users

Ready to implement? Say "YES" and I'll proceed!
