import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/Dialog';
import { Pill, Plus, Edit, Eye, Search, Trash2 } from 'lucide-react';
import api from '../lib/api';
import { formatCurrency } from '../lib/utils';

interface Medicine {
  MEDICINE_ID: number;
  SKU: string;
  MEDICINE_NAME: string;
  GENERIC_NAME: string | null;
  MANUFACTURER: string | null;
  CATEGORY: string | null;
  STRENGTH: string | null;
  DOSAGE_FORM: string | null;
  UNIT_PRICE: number;
  REQUIRES_PRESCRIPTION: string;
  LOW_STOCK_THRESHOLD: number;
  STATUS: string;
}

const emptyForm = {
  sku: '',
  medicineName: '',
  genericName: '',
  manufacturer: '',
  category: '',
  strength: '',
  dosageForm: '',
  unitPrice: '',
  requiresPrescription: false,
  lowStockThreshold: '10',
  status: 'ACTIVE',
};

export default function Medicines() {
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [selectedMedicine, setSelectedMedicine] = useState<Medicine | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState<Medicine | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchMedicines = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get<Medicine[]>('/medicines');
      setMedicines(res);
    } catch (e: any) {
      setError(e.message || 'Failed to load medicines');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchMedicines(); }, []);

  const categories = ['all', ...Array.from(new Set(medicines.map(m => m.CATEGORY).filter(Boolean) as string[]))];

  const filteredMedicines = medicines.filter(m =>
    (m.MEDICINE_NAME.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (m.GENERIC_NAME || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.SKU.toLowerCase().includes(searchTerm.toLowerCase())) &&
    (filterCategory === 'all' || m.CATEGORY === filterCategory)
  );

  const openAdd = () => {
    setForm({ ...emptyForm });
    setFormError('');
    setEditingMedicine(null);
    setIsAddDialogOpen(true);
  };

  const openEdit = (m: Medicine) => {
    setForm({
      sku: m.SKU,
      medicineName: m.MEDICINE_NAME,
      genericName: m.GENERIC_NAME || '',
      manufacturer: m.MANUFACTURER || '',
      category: m.CATEGORY || '',
      strength: m.STRENGTH || '',
      dosageForm: m.DOSAGE_FORM || '',
      unitPrice: String(m.UNIT_PRICE),
      requiresPrescription: m.REQUIRES_PRESCRIPTION === 'Y',
      lowStockThreshold: String(m.LOW_STOCK_THRESHOLD),
      status: m.STATUS,
    });
    setFormError('');
    setEditingMedicine(m);
    setIsAddDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.sku || !form.medicineName || !form.unitPrice) {
      setFormError('SKU, Medicine Name and Unit Price are required.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const payload = {
        sku: form.sku,
        medicineName: form.medicineName,
        genericName: form.genericName || null,
        manufacturer: form.manufacturer || null,
        category: form.category || null,
        strength: form.strength || null,
        dosageForm: form.dosageForm || null,
        unitPrice: parseFloat(form.unitPrice),
        requiresPrescription: form.requiresPrescription,
        lowStockThreshold: parseInt(form.lowStockThreshold) || 10,
        status: form.status,
      };
      if (editingMedicine) {
        await api.put(`/medicines/${editingMedicine.MEDICINE_ID}`, payload);
      } else {
        await api.post('/medicines', payload);
      }
      setIsAddDialogOpen(false);
      await fetchMedicines();
    } catch (e: any) {
      setFormError(e.response?.data?.error || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this medicine?')) return;
    try {
      await api.delete(`/medicines/${id}`);
      await fetchMedicines();
    } catch (e: any) {
      alert(e.response?.data?.error || 'Delete failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">Medicine Inventory</h1>
          <p className="text-gray-600 mt-1">Manage medicine master inventory</p>
        </div>
        <Button onClick={openAdd}>
          <Plus className="w-4 h-4 mr-2" />
          Add Medicine
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search medicines by name, generic name, or SKU..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat === 'all' ? 'All Categories' : cat}</option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Loading medicines...</div>
          ) : error ? (
            <div className="p-8 text-center text-red-500">{error}</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Medicine Name</TableHead>
                  <TableHead>Generic Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Manufacturer</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Prescription</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMedicines.length === 0 ? (
                  <TableRow><TableCell colSpan={9} className="text-center py-8 text-gray-500">No medicines found</TableCell></TableRow>
                ) : filteredMedicines.map((medicine) => (
                  <TableRow key={medicine.MEDICINE_ID}>
                    <TableCell className="font-medium">{medicine.SKU}</TableCell>
                    <TableCell>{medicine.MEDICINE_NAME}</TableCell>
                    <TableCell>{medicine.GENERIC_NAME || '-'}</TableCell>
                    <TableCell>{medicine.CATEGORY || '-'}</TableCell>
                    <TableCell>{medicine.MANUFACTURER || '-'}</TableCell>
                    <TableCell>{formatCurrency(medicine.UNIT_PRICE)}</TableCell>
                    <TableCell>
                      {medicine.REQUIRES_PRESCRIPTION === 'Y' ? (
                        <Badge variant="warning">Required</Badge>
                      ) : (
                        <Badge variant="default">Not Required</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={medicine.STATUS === 'ACTIVE' ? 'success' : 'error'}>{medicine.STATUS}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" onClick={() => setSelectedMedicine(medicine)}><Eye className="w-4 h-4" /></Button>
                        <Button variant="ghost" size="sm" onClick={() => openEdit(medicine)}><Edit className="w-4 h-4" /></Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDelete(medicine.MEDICINE_ID)}><Trash2 className="w-4 h-4 text-red-500" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* View Dialog */}
      <Dialog open={!!selectedMedicine} onOpenChange={() => setSelectedMedicine(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Medicine Details</DialogTitle></DialogHeader>
          {selectedMedicine && (
            <div className="grid grid-cols-2 gap-4">
              <div><p className="text-sm text-gray-600">SKU</p><p className="font-medium">{selectedMedicine.SKU}</p></div>
              <div><p className="text-sm text-gray-600">Medicine Name</p><p className="font-medium">{selectedMedicine.MEDICINE_NAME}</p></div>
              <div><p className="text-sm text-gray-600">Generic Name</p><p className="font-medium">{selectedMedicine.GENERIC_NAME || '-'}</p></div>
              <div><p className="text-sm text-gray-600">Category</p><p className="font-medium">{selectedMedicine.CATEGORY || '-'}</p></div>
              <div><p className="text-sm text-gray-600">Manufacturer</p><p className="font-medium">{selectedMedicine.MANUFACTURER || '-'}</p></div>
              <div><p className="text-sm text-gray-600">Strength</p><p className="font-medium">{selectedMedicine.STRENGTH || '-'}</p></div>
              <div><p className="text-sm text-gray-600">Dosage Form</p><p className="font-medium">{selectedMedicine.DOSAGE_FORM || '-'}</p></div>
              <div><p className="text-sm text-gray-600">Unit Price</p><p className="font-medium">{formatCurrency(selectedMedicine.UNIT_PRICE)}</p></div>
              <div><p className="text-sm text-gray-600">Low Stock Threshold</p><p className="font-medium">{selectedMedicine.LOW_STOCK_THRESHOLD}</p></div>
              <div><p className="text-sm text-gray-600">Prescription Required</p><Badge variant={selectedMedicine.REQUIRES_PRESCRIPTION === 'Y' ? 'warning' : 'default'}>{selectedMedicine.REQUIRES_PRESCRIPTION === 'Y' ? 'Yes' : 'No'}</Badge></div>
            </div>
          )}
          <DialogFooter><Button variant="secondary" onClick={() => setSelectedMedicine(null)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add/Edit Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingMedicine ? 'Edit Medicine' : 'Add New Medicine'}</DialogTitle>
            <DialogDescription>Enter medicine details</DialogDescription>
          </DialogHeader>
          {formError && <div className="text-red-500 text-sm bg-red-50 p-2 rounded">{formError}</div>}
          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
            <div className="grid grid-cols-2 gap-4">
              <div><label className="text-sm font-medium">SKU *</label><Input placeholder="e.g., MED-001" value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value })} /></div>
              <div><label className="text-sm font-medium">Medicine Name *</label><Input placeholder="Medicine name" value={form.medicineName} onChange={e => setForm({ ...form, medicineName: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="text-sm font-medium">Generic Name</label><Input placeholder="Generic name" value={form.genericName} onChange={e => setForm({ ...form, genericName: e.target.value })} /></div>
              <div><label className="text-sm font-medium">Category</label><Input placeholder="e.g., Antibiotic" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="text-sm font-medium">Manufacturer</label><Input placeholder="Manufacturer" value={form.manufacturer} onChange={e => setForm({ ...form, manufacturer: e.target.value })} /></div>
              <div><label className="text-sm font-medium">Strength</label><Input placeholder="e.g., 500mg" value={form.strength} onChange={e => setForm({ ...form, strength: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="text-sm font-medium">Dosage Form</label><Input placeholder="e.g., Tablet" value={form.dosageForm} onChange={e => setForm({ ...form, dosageForm: e.target.value })} /></div>
              <div><label className="text-sm font-medium">Unit Price (₹) *</label><Input type="number" placeholder="0.00" value={form.unitPrice} onChange={e => setForm({ ...form, unitPrice: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="text-sm font-medium">Low Stock Threshold</label><Input type="number" placeholder="10" value={form.lowStockThreshold} onChange={e => setForm({ ...form, lowStockThreshold: e.target.value })} /></div>
              <div>
                <label className="text-sm font-medium">Status</label>
                <select className="w-full px-3 py-2 border border-gray-300 rounded-lg" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="prescription" className="w-4 h-4" checked={form.requiresPrescription} onChange={e => setForm({ ...form, requiresPrescription: e.target.checked })} />
              <label htmlFor="prescription" className="text-sm font-medium">Prescription Required</label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setIsAddDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : editingMedicine ? 'Update Medicine' : 'Add Medicine'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
