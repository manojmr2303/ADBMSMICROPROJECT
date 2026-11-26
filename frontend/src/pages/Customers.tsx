import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/Dialog';
import { Users, Plus, Edit, Eye, Phone, Mail, MapPin, Trash2 } from 'lucide-react';
import api from '../lib/api';
import { formatDate } from '../lib/utils';

interface Customer {
  CUSTOMER_ID: number;
  FULL_NAME: string;
  PHONE: string | null;
  EMAIL: string | null;
  ADDRESS: string | null;
  DATE_OF_REGISTRATION: string | null;
  STATUS: string | null;
}

const emptyForm = { fullName: '', phone: '', email: '', address: '' };

export default function Customers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get<Customer[]>('/customers');
      setCustomers(res);
    } catch (e: any) {
      setError(e.message || 'Failed to load customers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCustomers(); }, []);

  const filteredCustomers = customers.filter(c =>
    c.FULL_NAME.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.PHONE || '').includes(searchTerm) ||
    (c.EMAIL || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const openAdd = () => { setForm({ ...emptyForm }); setFormError(''); setEditingCustomer(null); setIsAddDialogOpen(true); };
  const openEdit = (c: Customer) => {
    setForm({ fullName: c.FULL_NAME, phone: c.PHONE || '', email: c.EMAIL || '', address: c.ADDRESS || '' });
    setFormError(''); setEditingCustomer(c); setIsAddDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.fullName) { setFormError('Full Name is required.'); return; }
    setSaving(true); setFormError('');
    try {
      if (editingCustomer) {
        await api.put(`/customers/${editingCustomer.CUSTOMER_ID}`, form);
      } else {
        await api.post('/customers', form);
      }
      setIsAddDialogOpen(false);
      await fetchCustomers();
    } catch (e: any) {
      setFormError(e.response?.data?.error || 'Save failed');
    } finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this customer?')) return;
    try { await api.delete(`/customers/${id}`); await fetchCustomers(); }
    catch (e: any) { alert(e.response?.data?.error || 'Delete failed'); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">Customer Management</h1>
          <p className="text-gray-600 mt-1">Manage registered customers</p>
        </div>
        <Button onClick={openAdd}><Plus className="w-4 h-4 mr-2" />Add Customer</Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <Input placeholder="Search customers by name, phone, or email..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? <div className="p-8 text-center text-gray-500">Loading customers...</div>
            : error ? <div className="p-8 text-center text-red-500">{error}</div>
            : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer Name</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Registration Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCustomers.length === 0
                    ? <TableRow><TableCell colSpan={6} className="text-center py-8 text-gray-500">No customers found</TableCell></TableRow>
                    : filteredCustomers.map(c => (
                      <TableRow key={c.CUSTOMER_ID}>
                        <TableCell className="font-medium">{c.FULL_NAME}</TableCell>
                        <TableCell>{c.PHONE || '-'}</TableCell>
                        <TableCell>{c.EMAIL || '-'}</TableCell>
                        <TableCell>{c.DATE_OF_REGISTRATION ? formatDate(c.DATE_OF_REGISTRATION) : '-'}</TableCell>
                        <TableCell><Badge variant={c.STATUS === 'ACTIVE' ? 'success' : 'error'}>{c.STATUS || 'ACTIVE'}</Badge></TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="sm" onClick={() => setSelectedCustomer(c)}><Eye className="w-4 h-4" /></Button>
                            <Button variant="ghost" size="sm" onClick={() => openEdit(c)}><Edit className="w-4 h-4" /></Button>
                            <Button variant="ghost" size="sm" onClick={() => handleDelete(c.CUSTOMER_ID)}><Trash2 className="w-4 h-4 text-red-500" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            )}
        </CardContent>
      </Card>

      <Dialog open={!!selectedCustomer} onOpenChange={() => setSelectedCustomer(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Customer Details</DialogTitle></DialogHeader>
          {selectedCustomer && (
            <div className="space-y-3">
              <div><p className="text-sm text-gray-600">Name</p><p className="font-medium">{selectedCustomer.FULL_NAME}</p></div>
              <div className="flex items-center gap-2"><Phone className="w-4 h-4 text-gray-500" /><p>{selectedCustomer.PHONE || '-'}</p></div>
              <div className="flex items-center gap-2"><Mail className="w-4 h-4 text-gray-500" /><p>{selectedCustomer.EMAIL || '-'}</p></div>
              <div className="flex items-start gap-2"><MapPin className="w-4 h-4 text-gray-500 mt-1" /><p>{selectedCustomer.ADDRESS || '-'}</p></div>
              <div><p className="text-sm text-gray-600">Registration Date</p><p className="font-medium">{selectedCustomer.DATE_OF_REGISTRATION ? formatDate(selectedCustomer.DATE_OF_REGISTRATION) : '-'}</p></div>
            </div>
          )}
          <DialogFooter><Button variant="secondary" onClick={() => setSelectedCustomer(null)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{editingCustomer ? 'Edit Customer' : 'Add New Customer'}</DialogTitle></DialogHeader>
          {formError && <div className="text-red-500 text-sm bg-red-50 p-2 rounded">{formError}</div>}
          <div className="space-y-4">
            <div><label className="text-sm font-medium">Full Name *</label><Input placeholder="Customer full name" value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="text-sm font-medium">Phone</label><Input placeholder="Phone number" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
              <div><label className="text-sm font-medium">Email</label><Input placeholder="Email address" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
            </div>
            <div><label className="text-sm font-medium">Address</label><Input placeholder="Full address" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setIsAddDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : editingCustomer ? 'Update Customer' : 'Add Customer'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
