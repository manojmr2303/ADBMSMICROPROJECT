import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/Dialog';
import { Truck, Plus, Edit, Eye, Mail, Phone, MapPin, Trash2 } from 'lucide-react';
import api from '../lib/api';

interface Supplier {
  SUPPLIER_ID: number;
  SUPPLIER_NAME: string;
  CONTACT_NAME: string | null;
  PHONE: string | null;
  EMAIL: string | null;
  ADDRESS: string | null;
  STATUS: string;
}

const emptyForm = { supplierName: '', contactName: '', phone: '', email: '', address: '' };

export default function Suppliers() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchSuppliers = async () => {
    try {
      setLoading(true); setError('');
      const res = await api.get<Supplier[]>('/suppliers');
      setSuppliers(res);
    } catch (e: any) {
      setError(e.message || 'Failed to load suppliers');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchSuppliers(); }, []);

  const filteredSuppliers = suppliers.filter(s =>
    s.SUPPLIER_NAME.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (s.CONTACT_NAME || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const openAdd = () => { setForm({ ...emptyForm }); setFormError(''); setEditingSupplier(null); setIsAddDialogOpen(true); };
  const openEdit = (s: Supplier) => {
    setForm({ supplierName: s.SUPPLIER_NAME, contactName: s.CONTACT_NAME || '', phone: s.PHONE || '', email: s.EMAIL || '', address: s.ADDRESS || '' });
    setFormError(''); setEditingSupplier(s); setIsAddDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.supplierName) { setFormError('Supplier Name is required.'); return; }
    setSaving(true); setFormError('');
    try {
      if (editingSupplier) {
        await api.put(`/suppliers/${editingSupplier.SUPPLIER_ID}`, form);
      } else {
        await api.post('/suppliers', form);
      }
      setIsAddDialogOpen(false); await fetchSuppliers();
    } catch (e: any) { setFormError(e.response?.data?.error || 'Save failed'); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this supplier?')) return;
    try { await api.delete(`/suppliers/${id}`); await fetchSuppliers(); }
    catch (e: any) { alert(e.response?.data?.error || 'Delete failed'); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-navy">Supplier Management</h1><p className="text-gray-600 mt-1">Manage medicine suppliers and vendors</p></div>
        <Button onClick={openAdd}><Plus className="w-4 h-4 mr-2" />Add Supplier</Button>
      </div>

      <Card><CardContent className="p-4"><Input placeholder="Search suppliers by name or contact..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} /></CardContent></Card>

      <Card>
        <CardContent className="p-0">
          {loading ? <div className="p-8 text-center text-gray-500">Loading suppliers...</div>
            : error ? <div className="p-8 text-center text-red-500">{error}</div>
            : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Supplier Name</TableHead><TableHead>Contact Name</TableHead>
                    <TableHead>Phone</TableHead><TableHead>Email</TableHead>
                    <TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSuppliers.length === 0
                    ? <TableRow><TableCell colSpan={6} className="text-center py-8 text-gray-500">No suppliers found</TableCell></TableRow>
                    : filteredSuppliers.map(s => (
                      <TableRow key={s.SUPPLIER_ID}>
                        <TableCell className="font-medium">{s.SUPPLIER_NAME}</TableCell>
                        <TableCell>{s.CONTACT_NAME || '-'}</TableCell>
                        <TableCell>{s.PHONE || '-'}</TableCell>
                        <TableCell>{s.EMAIL || '-'}</TableCell>
                        <TableCell><Badge variant={s.STATUS === 'ACTIVE' ? 'success' : 'error'}>{s.STATUS}</Badge></TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="sm" onClick={() => setSelectedSupplier(s)}><Eye className="w-4 h-4" /></Button>
                            <Button variant="ghost" size="sm" onClick={() => openEdit(s)}><Edit className="w-4 h-4" /></Button>
                            <Button variant="ghost" size="sm" onClick={() => handleDelete(s.SUPPLIER_ID)}><Trash2 className="w-4 h-4 text-red-500" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            )}
        </CardContent>
      </Card>

      <Dialog open={!!selectedSupplier} onOpenChange={() => setSelectedSupplier(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>Supplier Details</DialogTitle></DialogHeader>
          {selectedSupplier && (
            <div className="space-y-3">
              <div><p className="text-sm text-gray-600">Supplier Name</p><p className="font-medium">{selectedSupplier.SUPPLIER_NAME}</p></div>
              <div><p className="text-sm text-gray-600">Contact Name</p><p className="font-medium">{selectedSupplier.CONTACT_NAME || '-'}</p></div>
              <div className="flex items-center gap-2"><Phone className="w-4 h-4 text-gray-500" /><p>{selectedSupplier.PHONE || '-'}</p></div>
              <div className="flex items-center gap-2"><Mail className="w-4 h-4 text-gray-500" /><p>{selectedSupplier.EMAIL || '-'}</p></div>
              <div className="flex items-start gap-2"><MapPin className="w-4 h-4 text-gray-500 mt-1" /><p>{selectedSupplier.ADDRESS || '-'}</p></div>
            </div>
          )}
          <DialogFooter><Button variant="secondary" onClick={() => setSelectedSupplier(null)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>{editingSupplier ? 'Edit Supplier' : 'Add New Supplier'}</DialogTitle></DialogHeader>
          {formError && <div className="text-red-500 text-sm bg-red-50 p-2 rounded">{formError}</div>}
          <div className="space-y-4">
            <div><label className="text-sm font-medium">Supplier Name *</label><Input placeholder="Supplier name" value={form.supplierName} onChange={e => setForm({ ...form, supplierName: e.target.value })} /></div>
            <div><label className="text-sm font-medium">Contact Name</label><Input placeholder="Contact person" value={form.contactName} onChange={e => setForm({ ...form, contactName: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="text-sm font-medium">Phone</label><Input placeholder="Phone" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
              <div><label className="text-sm font-medium">Email</label><Input placeholder="Email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
            </div>
            <div><label className="text-sm font-medium">Address</label><Input placeholder="Address" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setIsAddDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : editingSupplier ? 'Update Supplier' : 'Add Supplier'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
