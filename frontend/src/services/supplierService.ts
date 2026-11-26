import api from '../lib/api';

export interface OSupplier {
  SUPPLIER_ID: number;
  SUPPLIER_NAME: string;
  CONTACT_NAME?: string;
  PHONE?: string;
  EMAIL?: string;
  ADDRESS?: string;
  STATUS?: string;
  CREATED_AT?: string;
}

export const supplierService = {
  getAll: () => api.get<OSupplier[]>('/suppliers'),
  getById: (id: number) => api.get<OSupplier>(`/suppliers/${id}`),
  create: (data: any) => api.post<any>('/suppliers', data),
  update: (id: number, data: any) => api.put<any>(`/suppliers/${id}`, data),
  delete: (id: number) => api.delete<any>(`/suppliers/${id}`),
};
