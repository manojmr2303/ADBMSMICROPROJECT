export interface Branch {
  id: number;
  name: string;
  code: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  phone: string;
  email: string;
  manager: string;
  databaseSiteId: string;
  connectionStatus: 'online' | 'offline' | 'maintenance';
  status: 'active' | 'inactive';
  createdDate: string;
}

export interface Medicine {
  id: number;
  code: string;
  name: string;
  genericName: string;
  category: string;
  manufacturer: string;
  dosage: string;
  strength: string;
  form: string;
  unitPrice: number;
  barcode: string;
  prescriptionRequired: boolean;
  expiryDate: string;
  status: 'active' | 'inactive' | 'discontinued';
  createdDate: string;
  updatedDate: string;
}

export interface BranchStock {
  branchId: number;
  medicineId: number;
  availableQuantity: number;
  reservedQuantity: number;
  reorderLevel: number;
  batchNumber: string;
  batchExpiryDate: string;
  lastStockUpdate: string;
  stockStatus: 'in-stock' | 'low-stock' | 'out-of-stock' | 'expired';
}

export interface Supplier {
  id: number;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  status: 'active' | 'inactive';
}

export interface Customer {
  id: number;
  fullName: string;
  phone: string;
  email: string;
  address: string;
  dateOfRegistration: string;
  status: 'active' | 'inactive';
}

export interface Employee {
  id: number;
  name: string;
  branchId: number;
  role: 'Administrator' | 'Branch Manager' | 'Pharmacist' | 'Cashier' | 'Inventory Staff';
  phone: string;
  email: string;
  joiningDate: string;
  employmentStatus: 'active' | 'inactive' | 'terminated';
}

export interface Purchase {
  id: number;
  branchId: number;
  supplierId: number;
  purchaseDate: string;
  expectedDeliveryDate: string;
  totalAmount: number;
  status: 'pending' | 'received' | 'cancelled';
}

export interface PurchaseDetail {
  id: number;
  purchaseId: number;
  medicineId: number;
  quantity: number;
  unitCost: number;
  subtotal: number;
  batchNumber: string;
  expiryDate: string;
}

export interface Sale {
  id: number;
  branchId: number;
  customerId: number;
  employeeId: number;
  saleDate: string;
  totalAmount: number;
  discount: number;
  tax: number;
  finalAmount: number;
  status: 'completed' | 'cancelled' | 'refunded';
}

export interface SaleDetail {
  id: number;
  saleId: number;
  medicineId: number;
  batchId: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  subtotal: number;
}

export interface Payment {
  id: number;
  saleId: number;
  paymentMethod: 'Cash' | 'Card' | 'UPI' | 'Other';
  amount: number;
  paymentDate: string;
  status: 'completed' | 'pending' | 'failed';
  transactionReference: string;
}

export interface DatabaseSite {
  id: string;
  name: string;
  type: 'central' | 'branch';
  connectionStatus: 'online' | 'offline' | 'maintenance';
  lastHealthCheck: string;
  responseTime: number;
  failedRequestCount: number;
  availabilityPercentage: number;
}

export interface FragmentMetadata {
  id: number;
  name: string;
  sourceTable: string;
  fragmentationCondition: string;
  allocatedDatabase: string;
  recordCount: number;
  lastSyncTime: string;
  status: 'active' | 'inactive';
}

export interface ReplicationLog {
  id: number;
  tableName: string;
  operation: 'insert' | 'update' | 'delete';
  recordId: number;
  sourceDatabase: string;
  targetDatabase: string;
  status: 'pending' | 'success' | 'failed';
  timestamp: string;
  errorMessage?: string;
}

export interface ReplicationQueue {
  id: number;
  operation: 'insert' | 'update' | 'delete';
  tableName: string;
  recordData: any;
  targetDatabase: string;
  priority: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  createdAt: string;
  processedAt?: string;
  retryCount: number;
}

export interface ReplicationConflict {
  id: number;
  tableName: string;
  recordId: number;
  conflictType: 'version' | 'data' | 'delete';
  sourceData: any;
  targetData: any;
  detectedAt: string;
  status: 'unresolved' | 'resolved';
  resolution?: string;
}

export interface DistributedQueryLog {
  id: number;
  queryName: string;
  queryType: string;
  databaseSitesAccessed: string[];
  recordsRetrieved: number;
  executionTime: number;
  status: 'success' | 'failed';
  timestamp: string;
  errorMessage?: string;
}

export interface DatabaseHealthLog {
  id: number;
  databaseSite: string;
  status: 'online' | 'offline' | 'degraded';
  responseTime: number;
  errorCount: number;
  timestamp: string;
}

export interface BenchmarkRun {
  id: number;
  configuration: 'centralized' | 'fragmented' | 'fragmented-replicated';
  datasetSize: number;
  runDate: string;
  totalQueries: number;
  averageResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  throughput: number;
  availabilityPercentage: number;
  consistencyPercentage: number;
  replicationLag: number;
}

export interface User {
  id: number;
  username: string;
  email: string;
  name: string;
  branchId?: number;
  roles: string[];
  status: 'active' | 'inactive';
}

export interface CartItem {
  medicineId: number;
  medicineName: string;
  quantity: number;
  unitPrice: number;
  batchNumber: string;
  availableStock: number;
}
