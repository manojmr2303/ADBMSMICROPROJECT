import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/Dialog';
import { Plus, Eye, CheckCircle, Clock, XCircle, PackageCheck } from 'lucide-react';
import api from '../lib/api';
import { formatCurrency, formatDate } from '../lib/utils';

interface Purchase {
  PURCHASE_ID: number;
  BRANCH_ID: number;
  SUPPLIER_ID: number;
  PURCHASE_DATE: string;
  EXPECTED_DELIVERY_DATE: string | null;
  TOTAL_AMOUNT: number;
  STATUS: string;
  BRANCH_NAME?: string;
  SUPPLIER_NAME?: string;
}

interface Branch { BRANCH_ID: number; BRANCH_NAME: string; }
interface Supplier { SUPPLIER_ID: number; SUPPLIER_NAME: string; }
interface Medicine { MEDICINE_ID: number; MEDICINE_NAME: string; SKU: string; UNIT_PRICE: number; }

export default function Purchases() {
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [selectedPurchase, setSelectedPurchase] = useState<any | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [form, setForm] = useState({
    branchId: '',
    supplierId: '',
    expectedDeliveryDate: '',
    medicineId: '',
    quantity: '50',
    unitCost: '10',
    batchNumber: 'BATCH-001',
    expiryDate: '',
  });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchAll = async () => {
    try {
      setLoading(true);
      setError('');
      const [pRes, brRes, supRes, medRes] = await Promise.all([
        api.get<Purchase[]>('/purchases'),
        api.get<Branch[]>('/branches'),
        api.get<Supplier[]>('/suppliers'),
        api.get<Medicine[]>('/medicines?branchId=all'),
      ]);
      setPurchases(pRes);
      setBranches(brRes);
      setSuppliers(supRes);
      setMedicines(medRes);
    } catch (e: any) {
      setError(e.message || 'Failed to load purchases');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const filteredPurchases = purchases.filter(p =>
    (p.SUPPLIER_NAME || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.BRANCH_NAME || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    String(p.PURCHASE_ID).includes(searchTerm)
  );

  const openView = async (id: number) => {
    try {
      const res = await api.get(`/purchases/${id}`);
      setSelectedPurchase(res);
    } catch (e: any) {
      alert(e.message || 'Failed to load purchase details');
    }
  };

  const handleReceive = async (id: number) => {
    if (!window.confirm('Mark this purchase order as received and update branch stock?')) return;
    try {
      await api.put(`/purchases/${id}/receive`);
      await fetchAll();
    } catch (e: any) {
      alert(e.response?.data?.error || 'Failed to receive purchase');
    }
  };

  const handleCreate = async () => {
    if (!form.branchId || !form.supplierId || !form.medicineId || !form.quantity || !form.batchNumber) {
      setFormError('Branch, Supplier, Medicine, Quantity, and Batch Number are required.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await api.post('/purchases', {
        branchId: parseInt(form.branchId),
        supplierId: parseInt(form.supplierId),
        expectedDeliveryDate: form.expectedDeliveryDate || null,
        items: [{
          medicineId: parseInt(form.medicineId),
          quantity: parseInt(form.quantity),
          unitCost: parseFloat(form.unitCost) || 0,
          batchNumber: form.batchNumber,
          expiryDate: form.expiryDate || null,
        }],
      });
      setIsAddOpen(false);
      await fetchAll();
    } catch (e: any) {
      setFormError(e.response?.data?.error || 'Failed to create purchase order');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">Purchase Management</h1>
          <p className="text-gray-600 mt-1">Manage purchase orders from suppliers</p>
        </div>
        <Button onClick={() => { setFormError(''); setIsAddOpen(true); }}>
          <Plus className="w-4 h-4 mr-2" />
          Create Purchase Order
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <Input
            placeholder="Search purchases by supplier, branch, or ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Loading purchase orders...</div>
          ) : error ? (
            <div className="p-8 text-center text-red-500">{error}</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Purchase ID</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Purchase Date</TableHead>
                  <TableHead>Expected Delivery</TableHead>
                  <TableHead>Total Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPurchases.length === 0 ? (
                  <TableRow><TableCell colSpan={8} className="text-center py-8 text-gray-500">No purchase orders found</TableCell></TableRow>
                ) : filteredPurchases.map((p) => {
                  const status = (p.STATUS || 'pending').toLowerCase();
                  return (
                    <TableRow key={p.PURCHASE_ID}>
                      <TableCell className="font-medium">PO-{String(p.PURCHASE_ID).padStart(4, '0')}</TableCell>
                      <TableCell>{p.BRANCH_NAME || p.BRANCH_ID}</TableCell>
                      <TableCell>{p.SUPPLIER_NAME || p.SUPPLIER_ID}</TableCell>
                      <TableCell>{p.PURCHASE_DATE ? formatDate(p.PURCHASE_DATE) : '-'}</TableCell>
                      <TableCell>{p.EXPECTED_DELIVERY_DATE ? formatDate(p.EXPECTED_DELIVERY_DATE) : '-'}</TableCell>
                      <TableCell>{formatCurrency(p.TOTAL_AMOUNT)}</TableCell>
                      <TableCell>
                        <Badge
                          variant={status === 'received' ? 'success' : status === 'pending' ? 'warning' : 'error'}
                          className="flex items-center gap-1 w-fit"
                        >
                          {status === 'received' && <CheckCircle className="w-3 h-3" />}
                          {status === 'pending' && <Clock className="w-3 h-3" />}
                          {status === 'cancelled' && <XCircle className="w-3 h-3" />}
                          {p.STATUS}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {status === 'pending' && (
                            <Button variant="ghost" size="sm" title="Receive Stock" onClick={() => handleReceive(p.PURCHASE_ID)}>
                              <PackageCheck className="w-4 h-4 text-green-600" />
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" onClick={() => openView(p.PURCHASE_ID)}>
                            <Eye className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* View Details Dialog */}
      <Dialog open={!!selectedPurchase} onOpenChange={() => setSelectedPurchase(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Purchase Order Details (PO-{selectedPurchase ? String(selectedPurchase.PURCHASE_ID).padStart(4, '0') : ''})</DialogTitle></DialogHeader>
          {selectedPurchase && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><span className="text-gray-600">Status:</span> <strong>{selectedPurchase.STATUS}</strong></div>
                <div><span className="text-gray-600">Total Amount:</span> <strong>{formatCurrency(selectedPurchase.TOTAL_AMOUNT)}</strong></div>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Medicine</TableHead>
                    <TableHead>Batch</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead>Unit Cost</TableHead>
                    <TableHead>Subtotal</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(selectedPurchase.details || []).map((d: any) => (
                    <TableRow key={d.DETAIL_ID}>
                      <TableCell>{d.MEDICINE_NAME}</TableCell>
                      <TableCell>{d.BATCH_NUMBER}</TableCell>
                      <TableCell>{d.QUANTITY}</TableCell>
                      <TableCell>{formatCurrency(d.UNIT_COST)}</TableCell>
                      <TableCell>{formatCurrency(d.SUBTOTAL)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <DialogFooter><Button variant="secondary" onClick={() => setSelectedPurchase(null)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Purchase Order Dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>Create Purchase Order</DialogTitle></DialogHeader>
          {formError && <div className="text-red-500 text-sm bg-red-50 p-2 rounded">{formError}</div>}
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Branch *</label>
                <select className="w-full px-3 py-2 border border-gray-300 rounded-lg" value={form.branchId} onChange={e => setForm({ ...form, branchId: e.target.value })}>
                  <option value="">-- Select Branch --</option>
                  {branches.map(b => <option key={b.BRANCH_ID} value={b.BRANCH_ID}>{b.BRANCH_NAME}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">Supplier *</label>
                <select className="w-full px-3 py-2 border border-gray-300 rounded-lg" value={form.supplierId} onChange={e => setForm({ ...form, supplierId: e.target.value })}>
                  <option value="">-- Select Supplier --</option>
                  {suppliers.map(s => <option key={s.SUPPLIER_ID} value={s.SUPPLIER_ID}>{s.SUPPLIER_NAME}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Medicine *</label>
              <select className="w-full px-3 py-2 border border-gray-300 rounded-lg" value={form.medicineId} onChange={e => setForm({ ...form, medicineId: e.target.value })}>
                <option value="">-- Select Medicine --</option>
                {medicines.map(m => <option key={m.MEDICINE_ID} value={m.MEDICINE_ID}>{m.MEDICINE_NAME} ({m.SKU})</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="text-sm font-medium">Quantity *</label><Input type="number" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} /></div>
              <div><label className="text-sm font-medium">Unit Cost (₹) *</label><Input type="number" value={form.unitCost} onChange={e => setForm({ ...form, unitCost: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="text-sm font-medium">Batch Number *</label><Input value={form.batchNumber} onChange={e => setForm({ ...form, batchNumber: e.target.value })} /></div>
              <div><label className="text-sm font-medium">Expected Delivery</label><Input type="date" value={form.expectedDeliveryDate} onChange={e => setForm({ ...form, expectedDeliveryDate: e.target.value })} /></div>
            </div>
            <div><label className="text-sm font-medium">Batch Expiry Date</label><Input type="date" value={form.expiryDate} onChange={e => setForm({ ...form, expiryDate: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setIsAddOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={saving}>{saving ? 'Creating...' : 'Create Order'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
