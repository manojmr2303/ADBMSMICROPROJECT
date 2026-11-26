import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { FileText, Download, Printer, Calendar } from 'lucide-react';
import api from '../lib/api';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';

interface ReportDef {
  name: string;
  description: string;
  type: string;
}

interface ReportCategory {
  title: string;
  reports: ReportDef[];
}

const reportCategories: ReportCategory[] = [
  {
    title: 'Sales Reports',
    reports: [
      { name: 'Daily Sales Report', description: 'Sales summary for the day', type: 'sales_summary' },
      { name: 'Monthly Sales Report', description: 'Monthly sales analysis', type: 'sales_monthly' },
      { name: 'Branch-wise Sales', description: 'Sales comparison across branches', type: 'branch_sales' },
      { name: 'Top Selling Medicines', description: 'Best performing medicines', type: 'top_medicines' },
    ],
  },
  {
    title: 'Inventory Reports',
    reports: [
      { name: 'Stock Summary', description: 'Current stock levels', type: 'inventory_status' },
      { name: 'Low Stock Report', description: 'Medicines below reorder level', type: 'low_stock' },
      { name: 'Expiry Report', description: 'Near-expiry medicines', type: 'expiry' },
      { name: 'Stock Movement', description: 'Stock in and out history', type: 'stock_movements' },
    ],
  },
  {
    title: 'Purchase Reports',
    reports: [
      { name: 'Purchase History', description: 'All purchase orders', type: 'purchase_history' },
      { name: 'Supplier Performance', description: 'Supplier-wise analysis', type: 'supplier_performance' },
      { name: 'Pending Orders', description: 'Orders awaiting delivery', type: 'pending_orders' },
    ],
  },
  {
    title: 'Financial Reports',
    reports: [
      { name: 'Revenue Report', description: 'Total revenue analysis', type: 'revenue_summary' },
      { name: 'Payment Summary', description: 'Payment method breakdown', type: 'payment_summary' },
      { name: 'Tax Report', description: 'Tax collected summary', type: 'tax_summary' },
    ],
  },
];

const formatHeader = (key: string) =>
  key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

const formatValue = (v: any) => {
  if (v === null || v === undefined) return '-';
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) {
    return new Date(v).toLocaleString();
  }
  if (typeof v === 'number') return v.toLocaleString();
  return String(v);
};

export default function Reports() {
  const [selectedReport, setSelectedReport] = useState<ReportDef | null>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const generateReport = async (report: ReportDef) => {
    setSelectedReport(report);
    setLoading(true);
    setError('');
    setRows([]);
    try {
      const res = await api.get<{ rows: any[] }>(`/dashboard/reports?type=${report.type}`);
      setRows(res.rows || []);
    } catch (e: any) {
      setError(e.message || 'Failed to generate report');
    } finally {
      setLoading(false);
    }
  };

  const downloadCsv = () => {
    if (rows.length === 0) return;
    const headers = Object.keys(rows[0]);
    const csv = [
      headers.join(','),
      ...rows.map(r => headers.map(h => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedReport?.name || 'report'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">Reports</h1>
          <p className="text-gray-600 mt-1">Generate and view various reports (live Oracle data, filtered by selected branch)</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary">
            <Calendar className="w-4 h-4 mr-2" />
            Date Range
          </Button>
        </div>
      </div>

      {/* Report Categories */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {reportCategories.map((category, index) => (
          <Card key={index}>
            <CardHeader>
              <CardTitle>{category.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {category.reports.map((report) => (
                  <button
                    key={report.name}
                    onClick={() => generateReport(report)}
                    className={`w-full flex items-center justify-between p-3 rounded-lg transition-colors text-left ${
                      selectedReport?.name === report.name
                        ? 'bg-primary-50 border border-primary-200'
                        : 'bg-gray-50 hover:bg-gray-100'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="w-4 h-4 text-gray-500" />
                      <div>
                        <p className="font-medium text-sm text-navy">{report.name}</p>
                        <p className="text-xs text-gray-600">{report.description}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <span className="text-xs text-primary-600 font-medium">Generate</span>
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Report Output */}
      {selectedReport && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{selectedReport.name}</CardTitle>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={downloadCsv} disabled={rows.length === 0}>
                  <Download className="w-4 h-4 mr-2" />CSV
                </Button>
                <Button variant="secondary" size="sm" onClick={() => window.print()} disabled={rows.length === 0}>
                  <Printer className="w-4 h-4 mr-2" />Print
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="p-8 text-center text-gray-500">Generating report from Oracle...</div>
            ) : error ? (
              <div className="p-8 text-center text-red-500">{error}</div>
            ) : rows.length === 0 ? (
              <div className="p-8 text-center text-gray-500">No data found for this report.</div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      {columns.map(col => (
                        <TableHead key={col}>{formatHeader(col)}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row, i) => (
                      <TableRow key={i}>
                        {columns.map(col => (
                          <TableCell key={col}>{formatValue(row[col])}</TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <p className="text-xs text-gray-500 mt-3">{rows.length} row(s)</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Quick Generate */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Generate</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { name: 'Daily Sales Report', type: 'sales_summary' },
              { name: 'Stock Summary', type: 'inventory_status' },
              { name: 'Revenue Report', type: 'revenue_summary' },
            ].map(q => (
              <Button
                key={q.type}
                variant={selectedReport?.type === q.type ? 'primary' : 'secondary'}
                className="h-20 flex-col"
                onClick={() => generateReport({ name: q.name, description: '', type: q.type })}
              >
                <FileText className="w-6 h-6 mb-2" />
                {q.name}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
