import api from '../lib/api';

export interface OEmployee {
  EMPLOYEE_ID: number;
  EMPLOYEE_NAME: string;
  BRANCH_ID?: number;
  BRANCH_NAME?: string;
  ROLE: string;
  PHONE?: string;
  EMAIL?: string;
  JOINING_DATE?: string;
  EMPLOYMENT_STATUS?: string;
}

export const employeeService = {
  getAll: () => api.get<OEmployee[]>('/employees'),
  getById: (id: number) => api.get<OEmployee>(`/employees/${id}`),
  create: (data: any) => api.post<any>('/employees', data),
  update: (id: number, data: any) => api.put<any>(`/employees/${id}`, data),
  delete: (id: number) => api.delete<any>(`/employees/${id}`),
};
