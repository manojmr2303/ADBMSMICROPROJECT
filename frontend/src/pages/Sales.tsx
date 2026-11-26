import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { ShoppingCart, Plus, Minus, Search, X, CreditCard } from 'lucide-react';
import api from '../lib/api';
import { formatCurrency, formatDate } from '../lib/utils';

interface Sale {
  SALE_ID: number;
  BRANCH_ID: number;
  CUSTOMER_ID: number | null;
  EMPLOYEE_ID: number;
  SALE_DATE: string;
  TOTAL_AMOUNT: number;
  DISCOUNT: number;
  TAX: number;
  FINAL_AMOUNT: number;
  STATUS: string;
  BRANCH_NAME?: string;
  CUSTOMER_NAME?: string;
}

interface Medicine {
  MEDICINE_ID: number;
  SKU: string;
  MEDICINE_NAME: string;
  GENERIC_NAME: string | null;
  UNIT_PRICE: number;
  STATUS: string;
}

interface Branch {
  BRANCH_ID: number;
  BRANCH_NAME: string;
}

interface Customer {
  CUSTOMER_ID: number;
  FULL_NAME: string;
  PHONE: string | null;
}

interface CartItem {
  medicineId: number;
  name: string;
  unitPrice: number;
  quantity: number;
}

export default function Sales() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [medSearch, setMedSearch] = useState('');
  const [salesSearch, setSalesSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<string>('cash');
  const [submitting, setSubmitting] = useState(false);
  const [saleMessage, setSaleMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchAll = async () => {
    try {
      setLoading(true);
      setError('');
      const [salesRes, medRes, brRes, custRes] = await Promise.all([
        api.get<Sale[]>('/sales'),
        api.get<Medicine[]>('/medicines'),
        api.get<Branch[]>('/branches'),
        api.get<Customer[]>('/customers'),
      ]);
      setSales(salesRes);
      setMedicines(medRes);
      setBranches(brRes);
      setCustomers(custRes);
      if (brRes.length > 0 && !selectedBranchId) {
        setSelectedBranchId(String(brRes[0].BRANCH_ID));
      }
    } catch (e: any) {
      setError(e.message || 'Failed to load sales data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const addToCart = (med: Medicine) => {
    setSaleMessage(null);
    setCart(prev => {
      const existing = prev.find(i => i.medicineId === med.MEDICINE_ID);
      if (existing) {
        return prev.map(i => i.medicineId === med.MEDICINE_ID ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { medicineId: med.MEDICINE_ID, name: med.MEDICINE_NAME, unitPrice: Number(med.UNIT_PRICE), quantity: 1 }];
    });
  };

  const updateQty = (medicineId: number, delta: number) => {
    setCart(prev =>
      prev
        .map(i => i.medicineId === medicineId ? { ...i, quantity: i.quantity + delta } : i)
        .filter(i => i.quantity > 0)
    );
  };

  const removeFromCart = (medicineId: number) => {
    setCart(prev => prev.filter(i => i.medicineId !== medicineId));
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const discount = Number((cartTotal * 0.1).toFixed(2));
  const tax = Number(((cartTotal - discount) * 0.09).toFixed(2));
  const finalTotal = Number((cartTotal - discount + tax).toFixed(2));

  const handleCompleteSale = async () => {
    if (!selectedBranchId) {
      setSaleMessage({ type: 'error', text: 'Please select a branch.' });
      return;
    }
    if (cart.length === 0) {
      setSaleMessage({ type: 'error', text: 'Cart is empty.' });
      return;
    }
    setSubmitting(true);
    setSaleMessage(null);
    try {
      const res = await api.post('/sales', {
        branchId: parseInt(selectedBranchId),
        customerId: selectedCustomerId ? parseInt(selectedCustomerId) : null,
        discount,
        tax,
        paymentMethod,
        items: cart.map(item => ({
          medicineId: item.medicineId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        })),
      });
      setCart([]);
      setSaleMessage({ type: 'success', text: `Sale #${res.saleId} completed and saved to Oracle!` });
      const salesRes = await api.get<Sale[]>('/sales');
      setSales(salesRes);
    } catch (e: any) {
      setSaleMessage({ type: 'error', text: e.message || 'Failed to complete sale' });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredMedicines = medicines.filter(m =>
    m.MEDICINE_NAME.toLowerCase().includes(medSearch.toLowerCase()) ||
    m.SKU.toLowerCase().includes(medSearch.toLowerCase()) ||
    (m.GENERIC_NAME || '').toLowerCase().includes(medSearch.toLowerCase())
  );

  const filteredSales = sales.filter(s =>
    (s.CUSTOMER_NAME || 'Walk-in').toLowerCase().includes(salesSearch.toLowerCase()) ||
    (s.BRANCH_NAME || '').toLowerCase().includes(salesSearch.toLowerCase()) ||
    String(s.SALE_ID).includes(salesSearch)
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">Sales & Billing</h1>
          <p className="text-gray-600 mt-1">Point of Sale system</p>
        </div>
        <Button onClick={() => { setCart([]); setSaleMessage(null); }}>
          <Plus className="w-4 h-4 mr-2" />
          New Sale
        </Button>
      </div>

      {saleMessage && (
        <div className={`p-3 rounded-lg text-sm ${saleMessage.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          {saleMessage.text}
        </div>
      )}

      {/* POS Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Medicine Search */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Medicine Search</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search medicines by name, generic name, or SKU..."
                value={medSearch}
                onChange={e => setMedSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            {loading ? (
              <div className="py-8 text-center text-gray-500">Loading medicines...</div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 max-h-[380px] overflow-y-auto pr-1">
                {filteredMedicines.map((medicine) => (
                  <Card
                    key={medicine.MEDICINE_ID}
                    onClick={() => addToCart(medicine)}
                    className="cursor-pointer hover:shadow-md hover:border-primary-400 transition-all"
                  >
                    <CardContent className="p-4">
                      <p className="font-medium text-sm">{medicine.MEDICINE_NAME}</p>
                      <p className="text-xs text-gray-600 mt-1">{medicine.GENERIC_NAME || medicine.SKU}</p>
                      <p className="text-sm font-semibold text-primary-600 mt-2">{formatCurrency(medicine.UNIT_PRICE)}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Cart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Cart</span>
              <Badge variant="info">{cart.reduce((s, i) => s + i.quantity, 0)} items</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div>
                <label className="text-xs font-medium text-gray-600">Branch *</label>
                <select
                  className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg"
                  value={selectedBranchId}
                  onChange={e => setSelectedBranchId(e.target.value)}
                >
                  <option value="">-- Select Branch --</option>
                  {branches.map(b => <option key={b.BRANCH_ID} value={b.BRANCH_ID}>{b.BRANCH_NAME}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600">Customer (Optional)</label>
                <select
                  className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg"
                  value={selectedCustomerId}
                  onChange={e => setSelectedCustomerId(e.target.value)}
                >
                  <option value="">Walk-in Customer</option>
                  {customers.map(c => <option key={c.CUSTOMER_ID} value={c.CUSTOMER_ID}>{c.FULL_NAME}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-600">Payment Method</label>
                <select
                  className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg"
                  value={paymentMethod}
                  onChange={e => setPaymentMethod(e.target.value)}
                >
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="upi">UPI</option>
                  <option value="insurance">Insurance</option>
                </select>
              </div>
            </div>

            {cart.length === 0 ? (
              <div className="text-center py-6 text-gray-500">
                <ShoppingCart className="w-10 h-10 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Click a medicine to add to cart</p>
              </div>
            ) : (
              <div className="space-y-3">
                {cart.map((item) => (
                  <div key={item.medicineId} className="flex items-center justify-between pb-2 border-b border-gray-100">
                    <div className="flex-1 min-w-0 pr-2">
                      <p className="text-sm font-medium truncate">{item.name}</p>
                      <p className="text-xs text-gray-600">{formatCurrency(item.unitPrice)} x {item.quantity}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" className="p-1 h-7 w-7" onClick={() => updateQty(item.medicineId, -1)}>
                        <Minus className="w-3 h-3" />
                      </Button>
                      <span className="text-xs font-medium w-5 text-center">{item.quantity}</span>
                      <Button variant="ghost" size="sm" className="p-1 h-7 w-7" onClick={() => updateQty(item.medicineId, 1)}>
                        <Plus className="w-3 h-3" />
                      </Button>
                      <Button variant="ghost" size="sm" className="p-1 h-7 w-7 text-red-500" onClick={() => removeFromCart(item.medicineId)}>
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                ))}
                <div className="space-y-1.5 pt-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Subtotal</span>
                    <span>{formatCurrency(cartTotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Discount (10%)</span>
                    <span className="text-green-600">-{formatCurrency(discount)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Tax (9%)</span>
                    <span>{formatCurrency(tax)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-lg pt-2 border-t border-gray-200">
                    <span>Total</span>
                    <span className="text-primary-600">{formatCurrency(finalTotal)}</span>
                  </div>
                </div>
                <Button className="w-full" size="lg" onClick={handleCompleteSale} disabled={submitting}>
                  <CreditCard className="w-4 h-4 mr-2" />
                  {submitting ? 'Processing...' : 'Complete Sale'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Sales */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Sales</CardTitle>
          <div className="w-64">
            <Input placeholder="Filter sales..." value={salesSearch} onChange={e => setSalesSearch(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {error ? (
            <div className="p-8 text-center text-red-500">{error}</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sale ID</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Total Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSales.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8 text-gray-500">No sales found</TableCell></TableRow>
                ) : filteredSales.map((sale) => (
                  <TableRow key={sale.SALE_ID}>
                    <TableCell className="font-medium">SALE-{String(sale.SALE_ID).padStart(4, '0')}</TableCell>
                    <TableCell>{sale.BRANCH_NAME || sale.BRANCH_ID}</TableCell>
                    <TableCell>{sale.CUSTOMER_NAME || 'Walk-in'}</TableCell>
                    <TableCell>{sale.SALE_DATE ? formatDate(sale.SALE_DATE) : '-'}</TableCell>
                    <TableCell>{formatCurrency(sale.FINAL_AMOUNT)}</TableCell>
                    <TableCell>
                      <Badge variant={sale.STATUS?.toLowerCase() === 'completed' ? 'success' : 'error'}>
                        {sale.STATUS || 'completed'}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
