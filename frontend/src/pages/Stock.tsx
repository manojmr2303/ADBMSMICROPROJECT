import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/Dialog';
import { Package, Plus, AlertTriangle, Edit, Trash2 } from 'lucide-react';
import api from '../lib/api';
import { formatCurrency } from '../lib/utils';

interface StockItem {
  STOCK_ID: number;
  BRANCH_ID: number;
  BRANCH_NAME: string;
  MEDICINE_ID: number;
  MEDICINE_NAME: string;
  SKU: string;
  AVAILABLE_QUANTITY: number;
  RESERVED_QUANTITY: number;
  REORDER_LEVEL: number;
  BATCH_NUMBER: string | null;
  BATCH_EXPIRY_DATE: string | null;
  STOCK_STATUS: string | null;
}

interface Branch { BRANCH_ID: number; BRANCH_NAME: string; }
interface Medicine { MEDICINE_ID: number; MEDICINE_NAME: string; SKU: string; }

export default function Stock() {
  const [stockItems, setStockItems] = useState<StockItem[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('all');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingStock, setEditingStock] = useState<StockItem | null>(null);
  const [form, setForm] = useState({ branchId: '', medicineId: '', availableQuantity: '', reorderLevel: '10', batchNumber: '', batchExpiryDate: '' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchAll = async () => {
    try {
      setLoading(true); setError('');
      const [stockRes, brRes, medRes] = await Promise.all([
        api.get<StockItem[]>('/inventory'),
        api.get<Branch[]>('/branches'),
        api.get<Medicine[]>('/medicines?branchId=all'),
      ]);
      setStockItems(stockRes);
      setBranches(brRes);
      setMedicines(medRes);
    } catch (e: any) {
      setError(e.message || 'Failed to load stock data');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchAll(); }, []);

  const filteredStock = selectedBranch === 'all'
    ? stockItems
    : stockItems.filter(s => s.BRANCH_ID === parseInt(selectedBranch));

  const lowStockCount = filteredStock.filter(s => s.STOCK_STATUS === 'LOW_STOCK' || (s.AVAILABLE_QUANTITY <= s.REORDER_LEVEL)).length;

  const openAdd = () => {
    setForm({ branchId: '', medicineId: '', availableQuantity: '', reorderLevel: '10', batchNumber: '', batchExpiryDate: '' });
    setFormError(''); setEditingStock(null); setIsAddDialogOpen(true);
  };

  const openEdit = (s: StockItem) => {
    setForm({ branchId: String(s.BRANCH_ID), medicineId: String(s.MEDICINE_ID), availableQuantity: String(s.AVAILABLE_QUANTITY), reorderLevel: String(s.REORDER_LEVEL), batchNumber: s.BATCH_NUMBER || '', batchExpiryDate: s.BATCH_EXPIRY_DATE ? s.BATCH_EXPIRY_DATE.substring(0, 10) : '' });
    setFormError(''); setEditingStock(s); setIsAddDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.branchId || !form.medicineId || !form.availableQuantity) { setFormError('Branch, Medicine and Quantity are required.'); return; }
    setSaving(true); setFormError('');
    try {
      const payload = { branchId: parseInt(form.branchId), medicineId: parseInt(form.medicineId), availableQuantity: parseInt(form.availableQuantity), reorderLevel: parseInt(form.reorderLevel) || 10, batchNumber: form.batchNumber || null, batchExpiryDate: form.batchExpiryDate || null };
      if (editingStock) {
        await api.put(`/inventory/${editingStock.STOCK_ID}`, { availableQuantity: payload.availableQuantity, reorderLevel: payload.reorderLevel, batchNumber: payload.batchNumber, batchExpiryDate: payload.batchExpiryDate });
      } else {
        await api.post('/inventory', payload);
      }
      setIsAddDialogOpen(false); await fetchAll();
    } catch (e: any) { setFormError(e.response?.data?.error || 'Save failed'); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-navy">Stock Management</h1><p className="text-gray-600 mt-1">Monitor and manage branch-wise stock levels</p></div>
        <Button onClick={openAdd}><Plus className="w-4 h-4 mr-2" />Add Stock</Button>
      </div>

      {lowStockCount > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-yellow-600" />
          <p className="text-yellow-800"><strong>{lowStockCount}</strong> item(s) are running low on stock</p>
        </div>
      )}

      <Card>
        <CardContent className="p-4">
          <select className="px-4 py-2 border border-gray-300 rounded-lg" value={selectedBranch} onChange={e => setSelectedBranch(e.target.value)}>
            <option value="all">All Branches</option>
            {branches.map(b => <option key={b.BRANCH_ID} value={b.BRANCH_ID}>{b.BRANCH_NAME}</option>)}
          </select>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? <div className="p-8 text-center text-gray-500">Loading stock data...</div>
            : error ? <div className="p-8 text-center text-red-500">{error}</div>
            : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Branch</TableHead><TableHead>Medicine</TableHead><TableHead>SKU</TableHead>
                    <TableHead>Available Qty</TableHead><TableHead>Reorder Level</TableHead>
                    <TableHead>Batch No.</TableHead><TableHead>Stock Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStock.length === 0
                    ? <TableRow><TableCell colSpan={8} className="text-center py-8 text-gray-500">No stock records found</TableCell></TableRow>
                    : filteredStock.map(s => {
                      const isLow = s.AVAILABLE_QUANTITY <= s.REORDER_LEVEL;
                      return (
                        <TableRow key={s.STOCK_ID}>
                          <TableCell>{s.BRANCH_NAME}</TableCell>
                          <TableCell className="font-medium">{s.MEDICINE_NAME}</TableCell>
                          <TableCell>{s.SKU}</TableCell>
                          <TableCell className={isLow ? 'text-red-600 font-bold' : ''}>{s.AVAILABLE_QUANTITY}</TableCell>
                          <TableCell>{s.REORDER_LEVEL}</TableCell>
                          <TableCell>{s.BATCH_NUMBER || '-'}</TableCell>
                          <TableCell>
                            <Badge variant={isLow ? 'error' : 'success'}>
                              {isLow ? 'Low Stock' : 'In Stock'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="sm" onClick={() => openEdit(s)}><Edit className="w-4 h-4" /></Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                </TableBody>
              </Table>
            )}
        </CardContent>
      </Card>

      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>{editingStock ? 'Update Stock' : 'Add Stock Entry'}</DialogTitle></DialogHeader>
          {formError && <div className="text-red-500 text-sm bg-red-50 p-2 rounded">{formError}</div>}
          <div className="space-y-4">
            {!editingStock && (
              <>
                <div>
                  <label className="text-sm font-medium">Branch *</label>
                  <select className="w-full px-3 py-2 border border-gray-300 rounded-lg" value={form.branchId} onChange={e => setForm({ ...form, branchId: e.target.value })}>
                    <option value="">-- Select Branch --</option>
                    {branches.map(b => <option key={b.BRANCH_ID} value={b.BRANCH_ID}>{b.BRANCH_NAME}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium">Medicine *</label>
                  <select className="w-full px-3 py-2 border border-gray-300 rounded-lg" value={form.medicineId} onChange={e => setForm({ ...form, medicineId: e.target.value })}>
                    <option value="">-- Select Medicine --</option>
                    {medicines.map(m => <option key={m.MEDICINE_ID} value={m.MEDICINE_ID}>{m.MEDICINE_NAME} ({m.SKU})</option>)}
                  </select>
                </div>
              </>
            )}
            {editingStock && (
              <div className="bg-gray-50 p-3 rounded">
                <p className="text-sm text-gray-600">Medicine: <strong>{editingStock.MEDICINE_NAME}</strong> @ <strong>{editingStock.BRANCH_NAME}</strong></p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div><label className="text-sm font-medium">Available Quantity *</label><Input type="number" placeholder="0" value={form.availableQuantity} onChange={e => setForm({ ...form, availableQuantity: e.target.value })} /></div>
              <div><label className="text-sm font-medium">Reorder Level</label><Input type="number" placeholder="10" value={form.reorderLevel} onChange={e => setForm({ ...form, reorderLevel: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="text-sm font-medium">Batch Number</label><Input placeholder="Batch #" value={form.batchNumber} onChange={e => setForm({ ...form, batchNumber: e.target.value })} /></div>
              <div><label className="text-sm font-medium">Batch Expiry Date</label><Input type="date" value={form.batchExpiryDate} onChange={e => setForm({ ...form, batchExpiryDate: e.target.value })} /></div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setIsAddDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : editingStock ? 'Update Stock' : 'Add Stock'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
