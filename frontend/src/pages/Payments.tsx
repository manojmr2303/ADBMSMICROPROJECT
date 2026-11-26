import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { CreditCard, Search } from 'lucide-react';
import api from '../lib/api';
import { formatCurrency, formatDateTime } from '../lib/utils';

interface Payment {
  PAYMENT_ID: number;
  SALE_ID: number;
  PAYMENT_METHOD: string;
  AMOUNT: number;
  PAYMENT_DATE: string;
  STATUS: string;
  TRANSACTION_REFERENCE: string | null;
  BRANCH_NAME?: string;
  CUSTOMER_NAME?: string;
}

export default function Payments() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const fetchPayments = async () => {
      try {
        setLoading(true);
        setError('');
        const res = await api.get<Payment[]>('/payments');
        setPayments(res);
      } catch (e: any) {
        setError(e.message || 'Failed to load payments');
      } finally {
        setLoading(false);
      }
    };
    fetchPayments();
  }, []);

  const filteredPayments = payments.filter(p =>
    (p.TRANSACTION_REFERENCE || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.PAYMENT_METHOD.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.CUSTOMER_NAME || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">Payment Management</h1>
        <p className="text-gray-600 mt-1">View and manage payment transactions</p>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Search payments by reference, method, or customer..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-gray-600">Total Payments</p>
            <p className="text-2xl font-bold text-navy mt-2">{payments.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-gray-600">Total Amount</p>
            <p className="text-2xl font-bold text-navy mt-2">
              {formatCurrency(payments.reduce((sum, p) => sum + Number(p.AMOUNT || 0), 0))}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-gray-600">Completed</p>
            <p className="text-2xl font-bold text-green-600 mt-2">
              {payments.filter(p => (p.STATUS || '').toLowerCase() === 'completed').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-gray-600">Pending</p>
            <p className="text-2xl font-bold text-yellow-600 mt-2">
              {payments.filter(p => (p.STATUS || '').toLowerCase() === 'pending').length}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Loading payments...</div>
          ) : error ? (
            <div className="p-8 text-center text-red-500">{error}</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Payment ID</TableHead>
                  <TableHead>Sale ID</TableHead>
                  <TableHead>Payment Method</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Payment Date</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPayments.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-gray-500">No payments found</TableCell></TableRow>
                ) : filteredPayments.map((payment) => {
                  const status = (payment.STATUS || 'completed').toLowerCase();
                  return (
                    <TableRow key={payment.PAYMENT_ID}>
                      <TableCell className="font-medium">PAY-{String(payment.PAYMENT_ID).padStart(4, '0')}</TableCell>
                      <TableCell>SALE-{String(payment.SALE_ID).padStart(4, '0')}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 uppercase">
                          <CreditCard className="w-4 h-4 text-gray-500" />
                          {payment.PAYMENT_METHOD}
                        </div>
                      </TableCell>
                      <TableCell className="font-medium">{formatCurrency(payment.AMOUNT)}</TableCell>
                      <TableCell>{payment.PAYMENT_DATE ? formatDateTime(payment.PAYMENT_DATE) : '-'}</TableCell>
                      <TableCell className="font-mono text-sm">{payment.TRANSACTION_REFERENCE || '-'}</TableCell>
                      <TableCell>
                        <Badge variant={status === 'completed' ? 'success' : status === 'pending' ? 'warning' : 'error'}>
                          {payment.STATUS}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
