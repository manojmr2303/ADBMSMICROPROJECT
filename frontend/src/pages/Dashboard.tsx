import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import {
  Building2,
  Pill,
  Users,
  ShoppingCart,
  DollarSign,
  AlertTriangle,
  RefreshCw,
  Database,
} from 'lucide-react';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import api from '../lib/api';
import { formatCurrency, formatDate } from '../lib/utils';

const COLORS = ['#4F46E5', '#06B6D4', '#10B981', '#F59E0B', '#EC4899'];

export default function Dashboard() {
  const [summary, setSummary] = useState({
    totalBranches: 0,
    totalMedicines: 0,
    totalCustomers: 0,
    salesToday: 0,
    revenueMonth: 0,
    lowStockItems: 0,
    pendingReplication: 0,
    databaseAvailability: 100,
  });
  const [salesData, setSalesData] = useState<{ name: string; sales: number }[]>([]);
  const [branchSalesData, setBranchSalesData] = useState<{ name: string; sales: number }[]>([]);
  const [stockDistributionData, setStockDistributionData] = useState<{ name: string; value: number }[]>([]);
  const [recentSales, setRecentSales] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        setLoading(true);
        setError('');
        const [sumRes, trendRes, brRes, salesRes] = await Promise.all([
          api.get('/dashboard/summary'),
          api.get('/dashboard/sales-trend'),
          api.get('/dashboard/branch-comparison'),
          api.get('/sales'),
        ]);
        setSummary(sumRes);
        setSalesData((trendRes || []).map((r: any) => ({ name: r.DAY, sales: Number(r.SALES || 0) })));
        setBranchSalesData((brRes || []).map((r: any) => ({ name: r.BRANCH_NAME, sales: Number(r.SALES || 0) })));
        setStockDistributionData((brRes || []).map((r: any) => ({ name: r.BRANCH_NAME, value: Number(r.STOCK_QTY || 0) })));
        setRecentSales((salesRes || []).slice(0, 5));
      } catch (e: any) {
        setError(e.message || 'Failed to load dashboard data from Oracle');
      } finally {
        setLoading(false);
      }
    };
    loadDashboard();
  }, []);

  const kpiData = [
    { title: 'Total Branches', value: String(summary.totalBranches), icon: Building2 },
    { title: 'Total Medicines', value: String(summary.totalMedicines), icon: Pill },
    { title: 'Total Customers', value: String(summary.totalCustomers), icon: Users },
    { title: 'Sales Today', value: formatCurrency(summary.salesToday), icon: ShoppingCart },
    { title: 'Total Revenue', value: formatCurrency(summary.revenueMonth), icon: DollarSign },
    { title: 'Low Stock Items', value: String(summary.lowStockItems), icon: AlertTriangle, alert: true },
    { title: 'Pending Replication', value: String(summary.pendingReplication), icon: RefreshCw, warning: true },
    { title: 'Database Availability', value: `${summary.databaseAvailability}%`, icon: Database, success: true },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">Dashboard Overview</h1>
        <p className="text-gray-600 mt-1">Welcome to MediBranch - Multi-Branch Pharmacy Management (Live Oracle Data)</p>
      </div>

      {error && <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">{error}</div>}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiData.map((kpi, index) => {
          const Icon = kpi.icon;
          return (
            <Card key={index} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">{kpi.title}</p>
                    <p className="text-2xl font-bold text-navy mt-2">{loading ? '...' : kpi.value}</p>
                  </div>
                  <div
                    className={`p-3 rounded-lg ${
                      kpi.alert ? 'bg-yellow-100' : kpi.warning ? 'bg-orange-100' : kpi.success ? 'bg-green-100' : 'bg-primary-100'
                    }`}
                  >
                    <Icon
                      className={`w-6 h-6 ${
                        kpi.alert ? 'text-yellow-600' : kpi.warning ? 'text-orange-600' : kpi.success ? 'text-green-600' : 'text-primary-600'
                      }`}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Daily Sales Trend</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={salesData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="sales" stroke="#4F46E5" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Branch-wise Sales Comparison</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={branchSalesData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="sales" fill="#4F46E5" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Stock Distribution and Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Branch-wise Stock Distribution</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={stockDistributionData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {stockDistributionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Recent Sales Activity</CardTitle></CardHeader>
          <CardContent>
            {recentSales.length === 0 ? (
              <p className="text-sm text-gray-500">No recent sales recorded yet.</p>
            ) : (
              <div className="space-y-4">
                {recentSales.map((s) => (
                  <div key={s.SALE_ID} className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-green-100">
                      <ShoppingCart className="w-4 h-4 text-green-600" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-navy">
                        Sale #{s.SALE_ID} at {s.BRANCH_NAME || `Branch ${s.BRANCH_ID}`} - {formatCurrency(s.FINAL_AMOUNT)}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {s.CUSTOMER_NAME || 'Walk-in'} • {s.SALE_DATE ? formatDate(s.SALE_DATE) : ''}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
