import api from '../lib/api';

export interface OSale {
  SALE_ID: number;
  BRANCH_ID: number;
  BRANCH_NAME?: string;
  CUSTOMER_ID?: number;
  CUSTOMER_NAME?: string;
  EMPLOYEE_ID?: number;
  EMPLOYEE_NAME?: string;
  SALE_DATE?: string;
  TOTAL_AMOUNT?: number;
  DISCOUNT?: number;
  TAX?: number;
  FINAL_AMOUNT?: number;
  STATUS?: string;
}

export const salesService = {
  getAll: () => api.get<OSale[]>('/sales'),
  getById: (id: number) => api.get<any>(`/sales/${id}`),
  create: (data: any) => api.post<any>('/sales', data),
};

export interface OPayment {
  PAYMENT_ID: number;
  SALE_ID: number;
  PAYMENT_METHOD: string;
  AMOUNT: number;
  PAYMENT_DATE?: string;
  STATUS?: string;
  TRANSACTION_REFERENCE?: string;
  BRANCH_NAME?: string;
  CUSTOMER_NAME?: string;
}

export const paymentService = {
  getAll: () => api.get<OPayment[]>('/payments'),
  create: (data: any) => api.post<any>('/payments', data),
};

export interface OPurchase {
  PURCHASE_ID: number;
  BRANCH_ID: number;
  BRANCH_NAME?: string;
  SUPPLIER_ID: number;
  SUPPLIER_NAME?: string;
  PURCHASE_DATE?: string;
  EXPECTED_DELIVERY_DATE?: string;
  TOTAL_AMOUNT?: number;
  STATUS?: string;
}

export const purchaseService = {
  getAll: () => api.get<OPurchase[]>('/purchases'),
  getById: (id: number) => api.get<any>(`/purchases/${id}`),
  create: (data: any) => api.post<any>('/purchases', data),
  receive: (id: number) => api.put<any>(`/purchases/${id}/receive`, {}),
};
