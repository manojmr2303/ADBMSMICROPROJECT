import api from '../lib/api';

export interface OStock {
  STOCK_ID: number;
  BRANCH_ID: number;
  BRANCH_NAME?: string;
  MEDICINE_ID: number;
  MEDICINE_NAME?: string;
  SKU?: string;
  UNIT_PRICE?: number;
  AVAILABLE_QUANTITY: number;
  RESERVED_QUANTITY?: number;
  REORDER_LEVEL?: number;
  BATCH_NUMBER?: string;
  BATCH_EXPIRY_DATE?: string;
  LAST_STOCK_UPDATE?: string;
  STOCK_STATUS?: string;
}

export const stockService = {
  getAll: () => api.get<OStock[]>('/inventory'),
  getByBranch: (branchId: number) => api.get<OStock[]>(`/inventory/branch/${branchId}`),
  getLowStock: () => api.get<OStock[]>('/inventory/low-stock'),
  create: (data: any) => api.post<any>('/inventory', data),
  update: (id: number, data: any) => api.put<any>(`/inventory/${id}`, data),
};
