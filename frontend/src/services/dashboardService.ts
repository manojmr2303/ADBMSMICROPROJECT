import api from '../lib/api';

export interface DashboardSummary {
  totalBranches: number;
  totalMedicines: number;
  totalCustomers: number;
  salesToday: number;
  revenueMonth: number;
  lowStockItems: number;
  pendingReplication: number;
  databaseAvailability: number;
}

export const dashboardService = {
  getSummary: () => api.get<DashboardSummary>('/dashboard/summary'),
  getSalesTrend: () => api.get<any[]>('/dashboard/sales-trend'),
  getBranchComparison: () => api.get<any[]>('/dashboard/branch-comparison'),
};
