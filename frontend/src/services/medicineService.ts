import api from '../lib/api';

export interface OMedicine {
  MEDICINE_ID: number;
  SKU: string;
  MEDICINE_NAME: string;
  GENERIC_NAME?: string;
  MANUFACTURER?: string;
  CATEGORY?: string;
  STRENGTH?: string;
  DOSAGE_FORM?: string;
  UNIT_PRICE: number;
  REQUIRES_PRESCRIPTION: string;
  LOW_STOCK_THRESHOLD?: number;
  STATUS: string;
  VERSION_NO?: number;
  UPDATED_AT?: string;
}

export const medicineService = {
  getAll: (params?: { search?: string; category?: string }) => {
    const qs = params
      ? '?' + Object.entries(params).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v!)}`).join('&')
      : '';
    return api.get<OMedicine[]>(`/medicines${qs}`);
  },
  getById: (id: number) => api.get<OMedicine>(`/medicines/${id}`),
  create: (data: any) => api.post<any>('/medicines', data),
  update: (id: number, data: any) => api.put<any>(`/medicines/${id}`, data),
  delete: (id: number) => api.delete<any>(`/medicines/${id}`),
};
