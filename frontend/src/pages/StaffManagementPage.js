import { useEffect, useState } from 'react';
import { Users, UserPlus, Loader2 } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

const StaffManagementPage = () => {
  const { showToast } = useToast();

  const [staff, setStaff] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    department: 'IT Support',
    role: 'staff',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [staffRes, usersRes] = await Promise.all([
        api.get('/staff'),
        api.get('/staff/users'),
      ]);
      setStaff(staffRes.data.staff || []);
      setUsers(usersRes.data.users || []);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load staff and users'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddStaff = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/staff', form);
      showToast(`${form.name} added as ${form.role}`);
      setForm({ name: '', email: '', password: '', department: 'IT Support', role: 'staff' });
      await loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to add staff member'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUserUpdate = async (userId, updates) => {
    try {
      await api.put(`/staff/users/${userId}`, updates);
      showToast('User updated');
      await loadData();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update user'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 flex items-center gap-2">
          <Users className="w-6 h-6 text-blue-600" />
          IT Support Staff & User Management
        </h1>
        <p className="text-sm text-slate-600">
          Add IT support staff, monitor ticket workload, and manage user accounts
        </p>
      </div>

      {/* Add Support Staff */}
      <form onSubmit={handleAddStaff} className="card p-5 space-y-4">
        <h2 className="text-base font-semibold text-navy-900 flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-blue-600" />
          Add IT Support Staff
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            required
            className="input-field"
            placeholder="Full Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <input
            type="email"
            required
            className="input-field"
            placeholder="Email Address"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <input
            type="password"
            required
            minLength={6}
            className="input-field"
            placeholder="Temp Password (6+ chars)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <input
            type="text"
            className="input-field"
            placeholder="Department"
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
          />
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Adding...' : 'Add Staff'}
          </button>
        </div>
      </form>

      {/* Staff Workload Table */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-navy-900">IT Staff Workload Monitor</h2>
        </div>
        {loading ? (
          <div className="p-8 flex items-center justify-center gap-2 text-sm text-slate-600">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            Loading staff metrics...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                  <th className="px-4 py-3">Staff Member</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Assigned</th>
                  <th className="px-4 py-3">In Progress</th>
                  <th className="px-4 py-3">Pending</th>
                  <th className="px-4 py-3">Resolved</th>
                  <th className="px-4 py-3">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {staff.map((member) => (
                  <tr key={member._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-medium text-navy-900">{member.name}</div>
                      <div className="text-xs text-slate-500">{member.email}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{member.department}</td>
                    <td className="px-4 py-3 capitalize text-slate-700">{member.role}</td>
                    <td className="px-4 py-3 font-medium text-indigo-700">{member.workload?.assigned || 0}</td>
                    <td className="px-4 py-3 font-medium text-amber-700">{member.workload?.inProgress || 0}</td>
                    <td className="px-4 py-3 font-medium text-slate-700">{member.workload?.pending || 0}</td>
                    <td className="px-4 py-3 font-medium text-emerald-700">{member.workload?.resolved || 0}</td>
                    <td className="px-4 py-3 font-semibold text-navy-900">{member.workload?.totalAssigned || 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* All Users Management */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-navy-900">All Registered Users</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {users.map((u) => (
                <tr key={u._id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-medium text-navy-900">{u.name}</td>
                  <td className="px-4 py-3 text-slate-600">{u.email}</td>
                  <td className="px-4 py-3 text-slate-600">{u.department}</td>
                  <td className="px-4 py-3">
                    <select
                      className="rounded border border-slate-300 px-2 py-1 text-xs bg-white"
                      value={u.role}
                      onChange={(e) => handleUserUpdate(u._id, { role: e.target.value })}
                    >
                      <option value="employee">employee</option>
                      <option value="staff">staff</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium border ${
                        u.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-300'
                      }`}
                    >
                      {u.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleUserUpdate(u._id, { isActive: !u.isActive })}
                      className="text-xs font-medium text-blue-600 hover:text-blue-700"
                    >
                      {u.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default StaffManagementPage;
