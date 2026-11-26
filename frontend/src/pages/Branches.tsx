import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/Dialog';
import { Building2, Phone, Mail, Plus, Edit, Eye, Trash2 } from 'lucide-react';
import api from '../lib/api';

interface Branch {
  BRANCH_ID: number;
  BRANCH_CODE: string;
  BRANCH_NAME: string;
  CITY: string;
  STATE: string;
  PHONE: string | null;
  EMAIL: string | null;
  ADDRESS: string | null;
  STATUS: string;
  CREATED_AT: string;
}

const emptyForm = {
  branchCode: '',
  branchName: '',
  city: '',
  state: '',
  phone: '',
  email: '',
  address: '',
  status: 'ACTIVE',
};

export default function Branches() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchBranches = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get<Branch[]>('/branches');
      setBranches(res);
    } catch (e: any) {
      setError(e.message || 'Failed to load branches');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchBranches(); }, []);

  const filteredBranches = branches.filter(b =>
    b.BRANCH_NAME.toLowerCase().includes(searchTerm.toLowerCase()) ||
    b.BRANCH_CODE.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (b.CITY || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const openAdd = () => {
    setForm({ ...emptyForm });
    setFormError('');
    setEditingBranch(null);
    setIsAddDialogOpen(true);
  };

  const openEdit = (branch: Branch) => {
    setForm({
      branchCode: branch.BRANCH_CODE,
      branchName: branch.BRANCH_NAME,
      city: branch.CITY,
      state: branch.STATE,
      phone: branch.PHONE || '',
      email: branch.EMAIL || '',
      address: branch.ADDRESS || '',
      status: branch.STATUS,
    });
    setFormError('');
    setEditingBranch(branch);
    setIsAddDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.branchCode || !form.branchName || !form.city || !form.state) {
      setFormError('Branch Code, Name, City and State are required.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      if (editingBranch) {
        await api.put(`/branches/${editingBranch.BRANCH_ID}`, form);
      } else {
        await api.post('/branches', form);
      }
      setIsAddDialogOpen(false);
      await fetchBranches();
    } catch (e: any) {
      setFormError(e.response?.data?.error || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this branch?')) return;
    try {
      await api.delete(`/branches/${id}`);
      await fetchBranches();
    } catch (e: any) {
      alert(e.response?.data?.error || 'Delete failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy">Branch Management</h1>
          <p className="text-gray-600 mt-1">Manage pharmacy branches and their details</p>
        </div>
        <Button onClick={openAdd}>
          <Plus className="w-4 h-4 mr-2" />
          Add Branch
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <Input
            placeholder="Search branches by name, code, or city..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Loading branches...</div>
          ) : error ? (
            <div className="p-8 text-center text-red-500">{error}</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Branch Code</TableHead>
                  <TableHead>Branch Name</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBranches.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-gray-500">No branches found</TableCell>
                  </TableRow>
                ) : filteredBranches.map((branch) => (
                  <TableRow key={branch.BRANCH_ID}>
                    <TableCell className="font-medium">{branch.BRANCH_CODE}</TableCell>
                    <TableCell>{branch.BRANCH_NAME}</TableCell>
                    <TableCell>{branch.CITY}</TableCell>
                    <TableCell>{branch.STATE}</TableCell>
                    <TableCell>{branch.PHONE || '-'}</TableCell>
                    <TableCell>
                      <Badge variant={branch.STATUS === 'ACTIVE' ? 'success' : 'warning'}>
                        {branch.STATUS}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="sm" onClick={() => setSelectedBranch(branch)}>
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => openEdit(branch)}>
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDelete(branch.BRANCH_ID)}>
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* View Details Dialog */}
      <Dialog open={!!selectedBranch} onOpenChange={() => setSelectedBranch(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Branch Details</DialogTitle>
            <DialogDescription>View complete branch information</DialogDescription>
          </DialogHeader>
          {selectedBranch && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-sm text-gray-600">Branch Code</p><p className="font-medium">{selectedBranch.BRANCH_CODE}</p></div>
                <div><p className="text-sm text-gray-600">Branch Name</p><p className="font-medium">{selectedBranch.BRANCH_NAME}</p></div>
                <div><p className="text-sm text-gray-600">City</p><p className="font-medium">{selectedBranch.CITY}</p></div>
                <div><p className="text-sm text-gray-600">State</p><p className="font-medium">{selectedBranch.STATE}</p></div>
                <div className="flex items-center gap-2"><Phone className="w-4 h-4 text-gray-500" /><p className="font-medium">{selectedBranch.PHONE || '-'}</p></div>
                <div className="flex items-center gap-2"><Mail className="w-4 h-4 text-gray-500" /><p className="font-medium">{selectedBranch.EMAIL || '-'}</p></div>
              </div>
              <div><p className="text-sm text-gray-600">Address</p><p className="font-medium">{selectedBranch.ADDRESS || '-'}</p></div>
              <div><p className="text-sm text-gray-600">Status</p><Badge variant={selectedBranch.STATUS === 'ACTIVE' ? 'success' : 'warning'}>{selectedBranch.STATUS}</Badge></div>
            </div>
          )}
          <DialogFooter>
            <Button variant="secondary" onClick={() => setSelectedBranch(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add/Edit Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingBranch ? 'Edit Branch' : 'Add New Branch'}</DialogTitle>
            <DialogDescription>{editingBranch ? 'Update branch details' : 'Enter branch details to create a new pharmacy branch'}</DialogDescription>
          </DialogHeader>
          {formError && <div className="text-red-500 text-sm bg-red-50 p-2 rounded">{formError}</div>}
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Branch Code *</label>
                <Input placeholder="e.g., MB-CHN" value={form.branchCode} onChange={e => setForm({ ...form, branchCode: e.target.value })} />
              </div>
              <div>
                <label className="text-sm font-medium">Branch Name *</label>
                <Input placeholder="e.g., MediBranch Chennai" value={form.branchName} onChange={e => setForm({ ...form, branchName: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">City *</label>
                <Input placeholder="City" value={form.city} onChange={e => setForm({ ...form, city: e.target.value })} />
              </div>
              <div>
                <label className="text-sm font-medium">State *</label>
                <Input placeholder="State" value={form.state} onChange={e => setForm({ ...form, state: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Phone</label>
                <Input placeholder="Phone number" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <label className="text-sm font-medium">Email</label>
                <Input placeholder="Email address" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Address</label>
              <Input placeholder="Full address" value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium">Status</label>
              <select className="w-full px-3 py-2 border border-gray-300 rounded-lg" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setIsAddDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : editingBranch ? 'Update Branch' : 'Create Branch'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
