import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../components/ui/Dialog';
import { UserCog, Plus, Edit, Eye, Building2, Mail, Phone, Trash2 } from 'lucide-react';
import api from '../lib/api';
import { formatDate } from '../lib/utils';

interface Employee {
  EMPLOYEE_ID: number;
  EMPLOYEE_NAME: string;
  BRANCH_ID: number | null;
  BRANCH_NAME?: string;
  ROLE: string;
  PHONE: string | null;
  EMAIL: string | null;
  JOINING_DATE: string | null;
  EMPLOYMENT_STATUS: string | null;
}

interface Branch { BRANCH_ID: number; BRANCH_NAME: string; }

const emptyForm = { employeeName: '', branchId: '', role: 'Pharmacist', phone: '', email: '', joiningDate: '', employmentStatus: 'ACTIVE' };

export default function Employees() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const fetchAll = async () => {
    try {
      setLoading(true); setError('');
      const [empRes, brRes] = await Promise.all([api.get<Employee[]>('/employees'), api.get<Branch[]>('/branches')]);
      setEmployees(empRes);
      setBranches(brRes);
    } catch (e: any) {
      setError(e.message || 'Failed to load data');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchAll(); }, []);

  const filteredEmployees = employees.filter(e =>
    e.EMPLOYEE_NAME.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (e.EMAIL || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.ROLE.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getBranchName = (id: number | null) => {
    if (!id) return '-';
    return branches.find(b => b.BRANCH_ID === id)?.BRANCH_NAME || String(id);
  };

  const openAdd = () => { setForm({ ...emptyForm }); setFormError(''); setEditingEmployee(null); setIsAddDialogOpen(true); };
  const openEdit = (e: Employee) => {
    setForm({ employeeName: e.EMPLOYEE_NAME, branchId: String(e.BRANCH_ID || ''), role: e.ROLE, phone: e.PHONE || '', email: e.EMAIL || '', joiningDate: e.JOINING_DATE ? e.JOINING_DATE.substring(0, 10) : '', employmentStatus: e.EMPLOYMENT_STATUS || 'ACTIVE' });
    setFormError(''); setEditingEmployee(e); setIsAddDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.employeeName || !form.role) { setFormError('Employee Name and Role are required.'); return; }
    setSaving(true); setFormError('');
    try {
      const payload = { employeeName: form.employeeName, branchId: form.branchId ? parseInt(form.branchId) : null, role: form.role, phone: form.phone || null, email: form.email || null, joiningDate: form.joiningDate || null, employmentStatus: form.employmentStatus };
      if (editingEmployee) {
        await api.put(`/employees/${editingEmployee.EMPLOYEE_ID}`, payload);
      } else {
        await api.post('/employees', payload);
      }
      setIsAddDialogOpen(false); await fetchAll();
    } catch (e: any) { setFormError(e.response?.data?.error || 'Save failed'); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Delete this employee?')) return;
    try { await api.delete(`/employees/${id}`); await fetchAll(); }
    catch (e: any) { alert(e.response?.data?.error || 'Delete failed'); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-navy">Employee Management</h1><p className="text-gray-600 mt-1">Manage employees and roles</p></div>
        <Button onClick={openAdd}><Plus className="w-4 h-4 mr-2" />Add Employee</Button>
      </div>

      <Card><CardContent className="p-4"><Input placeholder="Search employees by name, email, or role..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} /></CardContent></Card>

      <Card>
        <CardContent className="p-0">
          {loading ? <div className="p-8 text-center text-gray-500">Loading employees...</div>
            : error ? <div className="p-8 text-center text-red-500">{error}</div>
            : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee Name</TableHead><TableHead>Branch</TableHead><TableHead>Role</TableHead>
                    <TableHead>Phone</TableHead><TableHead>Email</TableHead><TableHead>Joining Date</TableHead>
                    <TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredEmployees.length === 0
                    ? <TableRow><TableCell colSpan={8} className="text-center py-8 text-gray-500">No employees found</TableCell></TableRow>
                    : filteredEmployees.map(e => (
                      <TableRow key={e.EMPLOYEE_ID}>
                        <TableCell className="font-medium">{e.EMPLOYEE_NAME}</TableCell>
                        <TableCell>{getBranchName(e.BRANCH_ID)}</TableCell>
                        <TableCell>{e.ROLE}</TableCell>
                        <TableCell>{e.PHONE || '-'}</TableCell>
                        <TableCell>{e.EMAIL || '-'}</TableCell>
                        <TableCell>{e.JOINING_DATE ? formatDate(e.JOINING_DATE) : '-'}</TableCell>
                        <TableCell><Badge variant={e.EMPLOYMENT_STATUS === 'ACTIVE' ? 'success' : 'error'}>{e.EMPLOYMENT_STATUS || 'ACTIVE'}</Badge></TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="sm" onClick={() => setSelectedEmployee(e)}><Eye className="w-4 h-4" /></Button>
                            <Button variant="ghost" size="sm" onClick={() => openEdit(e)}><Edit className="w-4 h-4" /></Button>
                            <Button variant="ghost" size="sm" onClick={() => handleDelete(e.EMPLOYEE_ID)}><Trash2 className="w-4 h-4 text-red-500" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            )}
        </CardContent>
      </Card>

      <Dialog open={!!selectedEmployee} onOpenChange={() => setSelectedEmployee(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Employee Details</DialogTitle></DialogHeader>
          {selectedEmployee && (
            <div className="grid grid-cols-2 gap-4">
              <div><p className="text-sm text-gray-600">Name</p><p className="font-medium">{selectedEmployee.EMPLOYEE_NAME}</p></div>
              <div><p className="text-sm text-gray-600">Role</p><Badge variant="info">{selectedEmployee.ROLE}</Badge></div>
              <div><Building2 className="w-4 h-4 inline mr-1 text-gray-500" /><span>{getBranchName(selectedEmployee.BRANCH_ID)}</span></div>
              <div><Phone className="w-4 h-4 inline mr-1 text-gray-500" /><span>{selectedEmployee.PHONE || '-'}</span></div>
              <div><Mail className="w-4 h-4 inline mr-1 text-gray-500" /><span>{selectedEmployee.EMAIL || '-'}</span></div>
              <div><p className="text-sm text-gray-600">Joining Date</p><p>{selectedEmployee.JOINING_DATE ? formatDate(selectedEmployee.JOINING_DATE) : '-'}</p></div>
              <div><p className="text-sm text-gray-600">Status</p><Badge variant={selectedEmployee.EMPLOYMENT_STATUS === 'ACTIVE' ? 'success' : 'error'}>{selectedEmployee.EMPLOYMENT_STATUS}</Badge></div>
            </div>
          )}
          <DialogFooter><Button variant="secondary" onClick={() => setSelectedEmployee(null)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{editingEmployee ? 'Edit Employee' : 'Add New Employee'}</DialogTitle></DialogHeader>
          {formError && <div className="text-red-500 text-sm bg-red-50 p-2 rounded">{formError}</div>}
          <div className="space-y-4">
            <div><label className="text-sm font-medium">Employee Name *</label><Input placeholder="Full name" value={form.employeeName} onChange={e => setForm({ ...form, employeeName: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Branch</label>
                <select className="w-full px-3 py-2 border border-gray-300 rounded-lg" value={form.branchId} onChange={e => setForm({ ...form, branchId: e.target.value })}>
                  <option value="">-- Select Branch --</option>
                  {branches.map(b => <option key={b.BRANCH_ID} value={b.BRANCH_ID}>{b.BRANCH_NAME}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">Role *</label>
                <select className="w-full px-3 py-2 border border-gray-300 rounded-lg" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                  <option>Administrator</option><option>Branch Manager</option><option>Pharmacist</option><option>Cashier</option><option>Inventory Staff</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="text-sm font-medium">Phone</label><Input placeholder="Phone" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></div>
              <div><label className="text-sm font-medium">Email</label><Input placeholder="Email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="text-sm font-medium">Joining Date</label><Input type="date" value={form.joiningDate} onChange={e => setForm({ ...form, joiningDate: e.target.value })} /></div>
              <div>
                <label className="text-sm font-medium">Status</label>
                <select className="w-full px-3 py-2 border border-gray-300 rounded-lg" value={form.employmentStatus} onChange={e => setForm({ ...form, employmentStatus: e.target.value })}>
                  <option value="ACTIVE">ACTIVE</option><option value="INACTIVE">INACTIVE</option>
                </select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setIsAddDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving...' : editingEmployee ? 'Update Employee' : 'Add Employee'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
