import api from '../lib/api';

export interface OCustomer {
  CUSTOMER_ID: number;
  FULL_NAME: string;
  PHONE?: string;
  EMAIL?: string;
  ADDRESS?: string;
  DATE_OF_REGISTRATION?: string;
  STATUS?: string;
}

export const customerService = {
  getAll: () => api.get<OCustomer[]>('/customers'),
  getById: (id: number) => api.get<OCustomer>(`/customers/${id}`),
  create: (data: any) => api.post<any>('/customers', data),
  update: (id: number, data: any) => api.put<any>(`/customers/${id}`, data),
  delete: (id: number) => api.delete<any>(`/customers/${id}`),
};
