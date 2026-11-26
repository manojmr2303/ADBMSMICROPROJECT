# MediBranch - Multi-Branch Pharmacy Management System with Distributed Database

A complete full-stack pharmacy management system demonstrating advanced database concepts including horizontal fragmentation, data replication, distributed query processing, and performance benchmarking.

## 🏗️ Project Architecture

### Technology Stack

**Frontend:**
- React 19.3.1
- TypeScript 7.0.2
- Vite 8.3.8
- Tailwind CSS 3.4.0
- React Router 7.18.7
- Recharts 3.11.1
- Radix UI Components

**Backend:**
- Node.js v20.19.5
- Express.js 4.18.2
- TypeScript 5.3.3
- node-oracledb 5.5.0 (Oracle 11g compatible)
- JWT Authentication
- bcrypt Password Hashing
- Zod Validation

**Database:**
- Oracle Database 11g XE
- Logical Horizontal Fragmentation
- Asynchronous Replication
- Distributed Query Processing

**Performance Analysis:**
- Python 3.12.7
- cx_Oracle
- Pandas
- Matplotlib

## 📁 Project Structure

```
ADBMS  PROJECT/
├── frontend/              # React frontend application
│   ├── src/
│   │   ├── components/   # UI components
│   │   ├── pages/        # Page components
│   │   ├── services/     # API service layer
│   │   ├── lib/          # Utilities and API client
│   │   └── types/        # TypeScript types
│   └── package.json
│
├── backend/              # Express backend API
│   ├── src/
│   │   ├── config/       # Database configuration
│   │   ├── controllers/  # Route handlers
│   │   ├── routes/       # API routes
│   │   ├── middleware/   # Auth, error handling
│   │   └── types/        # TypeScript types
│   ├── package.json
│   └── .env
│
├── database/             # Oracle database scripts
│   ├── 01_create_user.sql
│   ├── 02_create_tables.sql
│   ├── 03_create_constraints.sql
│   ├── 04_create_indexes.sql
│   ├── 05_create_sequences.sql
│   ├── 06_create_triggers.sql
│   ├── 07_seed_data.sql
│   └── setup_database.bat
│
├── distributed/          # Distributed database implementation
│   ├── fragmentation/    # Horizontal fragmentation scripts
│   ├── replication/     # Replication procedures
│   ├── queries/         # Distributed query examples
│   └── monitoring/      # Health monitoring procedures
│
├── benchmarks/           # Performance benchmarking
│   ├── scripts/         # Python benchmark scripts
│   └── results/         # Benchmark results and charts
│
├── start-backend.bat     # Start backend server
├── start-frontend.bat    # Start frontend server
├── start-project.bat     # Start both servers
└── README.md
```

## 🚀 Quick Start

### Prerequisites

1. **Oracle Database 11g XE** installed and running
2. **Node.js v20** or higher
3. **Python 3.12** (for benchmarks)
4. **System password** for Oracle (default: manager)

### Step 1: Database Setup

1. Edit `database/setup_database.bat` and update Oracle credentials if needed
2. Run: `database\setup_database.bat`
3. This will create the MEDIBRANCH user, all tables, and seed data

**Default credentials:**
- Username: `medibranch`
- Password: `Medibranch@123`

### Step 2: Backend Setup

1. Navigate to backend directory: `cd backend`
2. Install dependencies: `npm install`
3. Create `.env` file (copy from `.env.example`)
4. Update database credentials in `.env` if needed
5. Start backend: `npm run dev`
   - Backend runs on: http://localhost:3000

### Step 3: Frontend Setup

1. Navigate to frontend directory: `cd frontend`
2. Install dependencies: `npm install`
3. Start frontend: `npm run dev`
   - Frontend runs on: http://localhost:5174

### Step 4: Quick Start (Both Servers)

Run: `start-project.bat` to start both backend and frontend simultaneously.

## 🗄️ Database Schema

### Core Tables

- **BRANCH** - Pharmacy branch information
- **MEDICINE** - Medicine master data
- **BRANCH_STOCK** - Branch-specific inventory
- **SUPPLIER** - Supplier information
- **CUSTOMER** - Customer data
- **EMPLOYEE** - Employee data
- **PURCHASE** - Purchase orders
- **PURCHASE_DETAIL** - Purchase line items
- **SALES** - Sales transactions
- **SALE_DETAIL** - Sale line items
- **PAYMENT** - Payment records

### Distributed Database Tables

- **DATABASE_SITE** - Database site metadata
- **FRAGMENT_METADATA** - Fragment allocation
- **REPLICATION_LOG** - Replication operation logs
- **REPLICATION_QUEUE** - Pending replication operations
- **REPLICATION_CONFLICT** - Conflict tracking
- **DISTRIBUTED_QUERY_LOG** - Distributed query logs
- **DATABASE_HEALTH_LOG** - Health monitoring

### Security Tables

- **APP_USER** - Application users
- **ROLE** - User roles
- **USER_ROLE** - User-role assignments
- **AUDIT_LOG** - Audit trail

### Performance Tables

- **BENCHMARK_RUN** - Benchmark executions
- **BENCHMARK_RESULT** - Benchmark metrics

## 🔄 Distributed Database Implementation

### Horizontal Fragmentation

Branch-specific data is logically fragmented by BRANCH_ID:

- **SALES_CBE**: Sales where BRANCH_ID = 1 (Coimbatore)
- **SALES_CHN**: Sales where BRANCH_ID = 2 (Chennai)
- **SALES_MDU**: Sales where BRANCH_ID = 3 (Madurai)
- **STOCK_CBE**: Stock where BRANCH_ID = 1
- **STOCK_CHN**: Stock where BRANCH_ID = 2
- **STOCK_MDU**: Stock where BRANCH_ID = 3

**Note:** This is logical fragmentation within a single Oracle instance. Physical fragmentation would require separate database instances.

### Data Replication

Medicine master data is replicated from Central Database to all Branch Databases:

- **Asynchronous replication** via triggers
- **Replication queue** for pending operations
- **Version-based conflict detection**
- **Retry mechanism** for failed operations
- **Conflict resolution** logging

Execute replication: `BEGIN PROCESS_REPLICATION_QUEUE; END;`

### Distributed Query Processing

Queries execute across branch fragments:

- **Total sales across branches** - Union of all sales fragments
- **Medicine availability check** - Query all stock fragments
- **Branch-wise comparisons** - Aggregate from fragments
- **Execution time logging** - Performance tracking

### Health Monitoring

Database site health is monitored:

- **Connection status** - Online/Offline/Degraded
- **Response time** - Query latency
- **Failed request count** - Error tracking
- **Availability percentage** - Uptime calculation

Execute health check: `BEGIN CHECK_DATABASE_HEALTH; END;`

## 📊 Performance Benchmarking

### Configurations Compared

1. **Centralized** - Single database, no fragmentation
2. **Fragmented** - Data fragmented by branch
3. **Fragmented + Replicated** - Fragmented with replication

### Metrics Measured

- Response Time (ms)
- Throughput (requests/sec)
- Availability (%)
- Consistency (%)
- Replication Lag (ms)

### Running Benchmarks

```bash
cd benchmarks/scripts
python performance_benchmark.py
```

Results are saved to:
- Database: BENCHMARK_RUN table
- Charts: `benchmarks/results/performance_comparison.png`

## 🔐 Authentication

### Default Admin User

- **Username:** admin
- **Password:** admin123 (change this in production!)

### JWT Authentication

- Token-based authentication
- Role-based access control
- Protected routes middleware
- 24-hour token expiration

### Roles

- Administrator - Full system access
- Branch Manager - Branch-level management
- Pharmacist - Pharmacy operations
- Cashier - Sales and billing
- Inventory Staff - Stock management

## 📡 API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/auth/me` - Get current user

### Branches
- `GET /api/branches` - List all branches
- `GET /api/branches/:id` - Get branch by ID
- `POST /api/branches` - Create branch
- `PUT /api/branches/:id` - Update branch
- `DELETE /api/branches/:id` - Delete branch

### Medicines
- `GET /api/medicines` - List all medicines
- `GET /api/medicines/:id` - Get medicine by ID
- `POST /api/medicines` - Create medicine
- `PUT /api/medicines/:id` - Update medicine
- `DELETE /api/medicines/:id` - Delete medicine

### Inventory
- `GET /api/inventory` - List all stock
- `GET /api/inventory/branch/:branchId` - Get branch stock
- `GET /api/inventory/low-stock` - Get low stock items
- `PUT /api/inventory/:id` - Update stock

### Sales
- `GET /api/sales` - List all sales
- `GET /api/sales/:id` - Get sale by ID
- `POST /api/sales` - Create sale

### Distributed Database
- `GET /api/distributed-db/sites` - Get database sites
- `GET /api/distributed-db/fragments` - Get fragment metadata
- `GET /api/distributed-db/query-logs` - Get query logs
- `POST /api/distributed-db/execute-query` - Execute distributed query

### Replication
- `GET /api/replication/logs` - Get replication logs
- `GET /api/replication/queue` - Get replication queue
- `GET /api/replication/conflicts` - Get conflicts
- `POST /api/replication/sync` - Trigger synchronization

### Performance
- `GET /api/performance/benchmarks` - Get benchmark results
- `POST /api/performance/run-benchmark` - Run benchmark

## 🧪 Testing

### Backend Tests

```bash
cd backend
npm test
```

### Database Tests

Run SQL scripts in SQL*Plus or SQL Developer to verify:
- Table creation
- Constraint enforcement
- Trigger execution
- Stored procedure functionality

### Integration Tests

1. Test authentication flow
2. Test CRUD operations
3. Test sales workflow
4. Test purchase workflow
5. Test replication
6. Test distributed queries

## 📝 Known Limitations

1. **Oracle 11g Compatibility**
   - Using node-oracledb v5.5 for Oracle 11g support
   - Thin mode not supported (requires Thick mode)
   - Limited to existing Oracle Client 11.2

2. **Logical Fragmentation**
   - Implemented as views within single Oracle instance
   - Physical fragmentation would require separate database instances
   - All data resides in single Oracle XE database

3. **Replication**
   - Implemented via triggers and queue
   - Not using Oracle Streams or GoldenGate
   - Synchronous to same database instance

4. **Benchmarking**
   - Simulated distributed execution
   - Actual physical distribution would show different results
   - Python cx_Oracle requires Oracle Instant Client

## 🔧 Troubleshooting

### Database Connection Issues

1. Verify Oracle listener is running: `lsnrctl status`
2. Check credentials in `.env` file
3. Ensure MEDIBRANCH user exists: `SELECT * FROM ALL_USERS WHERE USERNAME = 'MEDIBRANCH'`
4. Test connection: `sqlplus medibranch/Medibranch@123@localhost:1521/xe`

### Backend Issues

1. Check port 3000 is not in use
2. Verify Oracle client libraries are accessible
3. Check environment variables: `ORACLE_HOME`, `TNS_ADMIN`
4. Review logs for specific error messages

### Frontend Issues

1. Check port 5174 is not in use
2. Verify API URL in `.env` or VITE_API_URL
3. Check browser console for CORS errors
4. Ensure backend is running

## 📚 Academic Context

This project demonstrates Advanced Database Management System (ADBMS) concepts:

### Distributed Database Concepts
- ✅ Horizontal Fragmentation
- ✅ Fragment Allocation
- ✅ Fragment Reconstruction
- ✅ Distributed Query Processing
- ✅ Query Optimization

### Replication
- ✅ Asynchronous Replication
- ✅ Master-Slave Replication
- ✅ Conflict Detection
- ✅ Conflict Resolution
- ✅ Replication Queue Management

### Performance
- ✅ Benchmark Comparison
- ✅ Response Time Measurement
- ✅ Throughput Analysis
- ✅ Availability Monitoring
- ✅ Consistency Verification

## 📄 License

This is an academic project for educational purposes.

## 👥 Authors

Developed as an Advanced Database Management System project demonstrating distributed database concepts in a pharmacy management context.

## 🙏 Acknowledgments

- Oracle Database XE
- Node.js and Express community
- React and TypeScript communities
- Recharts for data visualization
