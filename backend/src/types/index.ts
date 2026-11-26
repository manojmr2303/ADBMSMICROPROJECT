export interface Branch {
  BRANCH_ID: number;
  BRANCH_CODE: string;
  BRANCH_NAME: string;
  ADDRESS?: string;
  CITY?: string;
  STATE?: string;
  POSTAL_CODE?: string;
  PHONE?: string;
  EMAIL?: string;
  MANAGER_NAME?: string;
  DATABASE_SITE_ID?: string;
  CONNECTION_STATUS: string;
  STATUS: string;
  CREATED_DATE: Date;
  UPDATED_DATE: Date;
}

export interface Medicine {
  MEDICINE_ID: number;
  MEDICINE_CODE: string;
  MEDICINE_NAME: string;
  GENERIC_NAME?: string;
  CATEGORY?: string;
  MANUFACTURER?: string;
  DOSAGE?: string;
  STRENGTH?: string;
  FORM?: string;
  UNIT_PRICE: number;
  BARCODE?: string;
  PRESCRIPTION_REQUIRED: string;
  EXPIRY_DATE?: Date;
  STATUS: string;
  CREATED_DATE: Date;
  UPDATED_DATE: Date;
  VERSION: number;
}

export interface BranchStock {
  STOCK_ID: number;
  BRANCH_ID: number;
  MEDICINE_ID: number;
  AVAILABLE_QUANTITY: number;
  RESERVED_QUANTITY: number;
  REORDER_LEVEL: number;
  BATCH_NUMBER?: string;
  BATCH_EXPIRY_DATE?: Date;
  LAST_STOCK_UPDATE: Date;
  STOCK_STATUS: string;
}

export interface Supplier {
  SUPPLIER_ID: number;
  SUPPLIER_NAME: string;
  CONTACT_PERSON?: string;
  PHONE?: string;
  EMAIL?: string;
  ADDRESS?: string;
  CITY?: string;
  STATE?: string;
  POSTAL_CODE?: string;
  STATUS: string;
  CREATED_DATE: Date;
}

export interface Customer {
  CUSTOMER_ID: number;
  FULL_NAME: string;
  PHONE?: string;
  EMAIL?: string;
  ADDRESS?: string;
  DATE_OF_REGISTRATION: Date;
  STATUS: string;
}

export interface Employee {
  EMPLOYEE_ID: number;
  EMPLOYEE_NAME: string;
  BRANCH_ID?: number;
  ROLE: string;
  PHONE?: string;
  EMAIL?: string;
  JOINING_DATE?: Date;
  EMPLOYMENT_STATUS: string;
}

export interface Purchase {
  PURCHASE_ID: number;
  BRANCH_ID: number;
  SUPPLIER_ID: number;
  PURCHASE_DATE: Date;
  EXPECTED_DELIVERY_DATE?: Date;
  TOTAL_AMOUNT?: number;
  STATUS: string;
  CREATED_BY?: number;
  CREATED_DATE: Date;
}

export interface Sales {
  SALE_ID: number;
  BRANCH_ID: number;
  CUSTOMER_ID?: number;
  EMPLOYEE_ID: number;
  SALE_DATE: Date;
  TOTAL_AMOUNT?: number;
  DISCOUNT: number;
  TAX: number;
  FINAL_AMOUNT?: number;
  STATUS: string;
}

export interface Payment {
  PAYMENT_ID: number;
  SALE_ID: number;
  PAYMENT_METHOD: string;
  AMOUNT: number;
  PAYMENT_DATE: Date;
  STATUS: string;
  TRANSACTION_REFERENCE?: string;
}

export interface DatabaseSite {
  SITE_ID: string;
  SITE_NAME: string;
  SITE_TYPE: string;
  CONNECTION_STRING?: string;
  CONNECTION_STATUS: string;
  LAST_HEALTH_CHECK?: Date;
  RESPONSE_TIME?: number;
  FAILED_REQUEST_COUNT: number;
  AVAILABILITY_PERCENTAGE: number;
}

export interface FragmentMetadata {
  FRAGMENT_ID: number;
  FRAGMENT_NAME: string;
  SOURCE_TABLE: string;
  FRAGMENTATION_CONDITION?: string;
  ALLOCATED_DATABASE: string;
  RECORD_COUNT: number;
  LAST_SYNC_TIME?: Date;
  STATUS: string;
}

export interface ReplicationLog {
  LOG_ID: number;
  TABLE_NAME: string;
  OPERATION: string;
  RECORD_ID?: number;
  SOURCE_DATABASE: string;
  TARGET_DATABASE: string;
  STATUS: string;
  TIMESTAMP: Date;
  ERROR_MESSAGE?: string;
}

export interface ReplicationQueue {
  QUEUE_ID: number;
  OPERATION: string;
  TABLE_NAME: string;
  RECORD_DATA?: string;
  TARGET_DATABASE: string;
  PRIORITY: number;
  STATUS: string;
  CREATED_AT: Date;
  PROCESSED_AT?: Date;
  RETRY_COUNT: number;
}

export interface ReplicationConflict {
  CONFLICT_ID: number;
  TABLE_NAME: string;
  RECORD_ID?: number;
  CONFLICT_TYPE: string;
  SOURCE_DATA?: string;
  TARGET_DATA?: string;
  DETECTED_AT: Date;
  STATUS: string;
  RESOLUTION?: string;
}

export interface DistributedQueryLog {
  LOG_ID: number;
  QUERY_NAME?: string;
  QUERY_TYPE?: string;
  DATABASE_SITES_ACCESSED?: string;
  RECORDS_RETRIEVED?: number;
  EXECUTION_TIME?: number;
  STATUS: string;
  TIMESTAMP: Date;
  ERROR_MESSAGE?: string;
}

export interface DatabaseHealthLog {
  LOG_ID: number;
  DATABASE_SITE: string;
  STATUS: string;
  RESPONSE_TIME?: number;
  ERROR_COUNT: number;
  TIMESTAMP: Date;
}

export interface BenchmarkRun {
  RUN_ID: number;
  CONFIGURATION: string;
  DATASET_SIZE?: number;
  RUN_DATE: Date;
  TOTAL_QUERIES?: number;
  AVERAGE_RESPONSE_TIME?: number;
  MIN_RESPONSE_TIME?: number;
  MAX_RESPONSE_TIME?: number;
  THROUGHPUT?: number;
  AVAILABILITY_PERCENTAGE?: number;
  CONSISTENCY_PERCENTAGE?: number;
  REPLICATION_LAG?: number;
}

export interface AppUser {
  USER_ID: number;
  USERNAME: string;
  PASSWORD_HASH: string;
  EMAIL?: string;
  FULL_NAME?: string;
  BRANCH_ID?: number;
  STATUS: string;
  CREATED_DATE: Date;
  LAST_LOGIN?: Date;
}

export interface JwtPayload {
  userId: number;
  email: string;
  username?: string;
  fullName: string;
  roles: string[];
  branchId: number | null;
  branchName?: string | null;
  branchCode?: string | null;
  isHeadAdmin: boolean;
}
