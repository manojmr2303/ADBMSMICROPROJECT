import api from '../lib/api';

export interface OBranch {
  BRANCH_ID: number;
  BRANCH_CODE: string;
  BRANCH_NAME: string;
  CITY?: string;
  STATE?: string;
  PHONE?: string;
  EMAIL?: string;
  ADDRESS?: string;
  STATUS: string;
  SITE_KEY?: string;
  SITE_ENABLED?: string;
  CREATED_AT?: string;
}

export const branchService = {
  getAll: () => api.get<OBranch[]>('/branches'),
  getById: (id: number) => api.get<OBranch>(`/branches/${id}`),
  create: (data: any) => api.post<any>('/branches', data),
  update: (id: number, data: any) => api.put<any>(`/branches/${id}`, data),
  delete: (id: number) => api.delete<any>(`/branches/${id}`),
};
