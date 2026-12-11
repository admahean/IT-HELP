import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  UserCheck,
  Edit3,
  Trash2,
  Paperclip,
  Clock,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import api, { BACKEND_ORIGIN, extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StatusBadge, PriorityBadge } from '../components/StatusBadge';

const STATUS_OPTIONS = ['Open', 'Assigned', 'In Progress', 'Pending', 'Resolved', 'Closed'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
const CATEGORIES = [
  'Network & Wi-Fi',
  'Hardware',
  'Software',
  'Access & Login',
  'Printer & Peripherals',
  'Email & Collaboration',
  'Security',
  'Other',
];

const TicketDetailPage = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [ticket, setTicket] = useState(null);
  const [activities, setActivities] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Assignment & Status controls
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [newStatus, setNewStatus] = useState('In Progress');
  const [note, setNote] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Edit modal state
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    category: 'Other',
    priority: 'Medium',
  });

  const loadTicket = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/tickets/${id}`);
      const t = res.data.ticket;
      setTicket(t);
      setActivities(res.data.activities || []);
      setSelectedStaffId(t.assignedTo?._id || '');
      setNewStatus(t.status || 'In Progress');
      setEditForm({
        title: t.title,
        description: t.description,
        category: t.category,
        priority: t.priority,
      });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load ticket details'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTicket();
    if (user?.role === 'admin') {
      api
        .get('/staff')
        .then((res) => setStaffList(res.data.staff || []))
        .catch(() => {});
    }
  }, [id, user?.role]);

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!selectedStaffId) return;
    setActionLoading(true);
    try {
      await api.put(`/tickets/${id}/assign`, { staffId: selectedStaffId });
      showToast('Ticket assigned successfully');
      await loadTicket();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to assign ticket'), 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      await api.put(`/tickets/${id}/status`, {
        status: newStatus,
        note,
        resolutionNotes: ['Resolved', 'Closed'].includes(newStatus) ? note : undefined,
      });
      setNote('');
      showToast(`Ticket updated to ${newStatus}`);
      await loadTicket();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update status'), 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAcceptTicket = async () => {
    setActionLoading(true);
    try {
      await api.put(`/tickets/${id}/status`, {
        status: 'In Progress',
        note: 'Ticket accepted and investigation started.',
      });
      showToast('Ticket accepted (In Progress)');
      await loadTicket();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to accept ticket'), 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      await api.put(`/tickets/${id}`, editForm);
      setEditing(false);
      showToast('Ticket updated');
      await loadTicket();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update ticket'), 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete ticket ${ticket.ticketId}? This action cannot be undone.`)) {
      return;
    }
    try {
      await api.delete(`/tickets/${id}`);
      showToast('Ticket deleted');
      navigate('/tickets');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to delete ticket'), 'error');
    }
  };

  if (loading) {
    return (
      <div className="card p-8 flex items-center justify-center gap-2 text-sm text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
        Loading ticket...
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="space-y-4">
        <Link to="/tickets" className="inline-flex items-center gap-1.5 text-sm text-slate-600">
          <ArrowLeft className="w-4 h-4" />
          Back to Tickets
        </Link>
        <div className="card p-6 text-sm text-red-700 bg-red-50 border-red-200">
          {error || 'Ticket not found'}
        </div>
      </div>
    );
  }

  const isOwner = ticket.createdBy?._id === user?.id;
  const canEdit =
    user?.role === 'admin' || (isOwner && ['Open', 'Assigned'].includes(ticket.status));
  const canDelete = user?.role === 'admin' || (isOwner && ticket.status === 'Open');
  const canUpdateStatus =
    user?.role === 'admin' ||
    (user?.role === 'staff' && ticket.assignedTo?._id === user?.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Link
            to="/tickets"
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-navy-900 mb-1"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Tickets
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold text-navy-900">{ticket.ticketId}</h1>
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
          </div>
        </div>

        <div className="flex items-center gap-2">
          {user?.role === 'staff' && ticket.status === 'Assigned' && (
            <button
              type="button"
              onClick={handleAcceptTicket}
              disabled={actionLoading}
              className="btn-primary"
            >
              <CheckCircle2 className="w-4 h-4" />
              Accept Ticket
            </button>
          )}
          {canEdit && (
            <button type="button" onClick={() => setEditing((v) => !v)} className="btn-secondary">
              <Edit3 className="w-4 h-4" />
              {editing ? 'Close Edit' : 'Edit'}
            </button>
          )}
          {canDelete && (
            <button type="button" onClick={handleDelete} className="btn-danger">
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
          )}
        </div>
      </div>

      {editing && (
        <form onSubmit={handleEditSave} className="card p-5 space-y-4 border-blue-200">
          <h2 className="text-base font-semibold text-navy-900">Edit Ticket Details</h2>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Title</label>
            <input
              type="text"
              required
              className="input-field"
              value={editForm.title}
              onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
              <select
                className="input-field"
                value={editForm.category}
                onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Priority</label>
              <select
                className="input-field"
                value={editForm.priority}
                onChange={(e) => setEditForm({ ...editForm, priority: e.target.value })}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
            <textarea
              rows={4}
              required
              className="input-field"
              value={editForm.description}
              onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={actionLoading} className="btn-primary">
              Save Changes
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Problem, Resolution, Activity History */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card p-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-navy-900">{ticket.title}</h2>
              <p className="text-xs text-slate-500 mt-1">
                Category: <span className="font-medium text-slate-700">{ticket.category}</span>
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-sm text-slate-800 whitespace-pre-wrap">
              {ticket.description}
            </div>

            {ticket.attachment?.path && (
              <div className="flex items-center gap-2 text-sm">
                <Paperclip className="w-4 h-4 text-blue-600" />
                <a
                  href={`${BACKEND_ORIGIN}${ticket.attachment.path}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 hover:underline font-medium"
                >
                  {ticket.attachment.originalName || 'View Attachment'}
                </a>
              </div>
            )}
          </div>

          {ticket.resolution?.notes && (
            <div className="card p-6 border-emerald-200 bg-emerald-50/40">
              <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm mb-2">
                <CheckCircle2 className="w-4 h-4" />
                Resolution Notes
              </div>
              <p className="text-sm text-slate-800 whitespace-pre-wrap">{ticket.resolution.notes}</p>
              {ticket.resolution.resolvedAt && (
                <p className="text-xs text-slate-500 mt-2">
                  Resolved on {new Date(ticket.resolution.resolvedAt).toLocaleString()}
                  {ticket.resolution.resolvedBy?.name ? ` by ${ticket.resolution.resolvedBy.name}` : ''}
                </p>
              )}
            </div>
          )}

          {/* Activity History */}
          <div className="card p-6">
            <h3 className="text-base font-semibold text-navy-900 mb-4 flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600" />
              Ticket Activity History
            </h3>
            {activities.length === 0 ? (
              <p className="text-sm text-slate-500">No activity recorded yet.</p>
            ) : (
              <div className="space-y-4">
                {activities.map((act) => (
                  <div key={act._id} className="border-l-2 border-blue-200 pl-4 py-0.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-sm font-medium text-navy-900">{act.action}</span>
                      <span className="text-xs text-slate-400">
                        {new Date(act.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{act.description}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      By {act.performedBy?.name || 'System'} ({act.performedBy?.role || 'user'})
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Metadata & Workflow Controls */}
        <div className="space-y-6">
          <div className="card p-5 space-y-3 text-sm">
            <h3 className="font-semibold text-navy-900 border-b border-slate-100 pb-2">
              Ticket Metadata
            </h3>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Created By</span>
              <span className="font-medium text-slate-900 text-right">
                {ticket.createdBy?.name}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Department</span>
              <span className="font-medium text-slate-900 text-right">
                {ticket.employeeDetails?.department || ticket.createdBy?.department || 'General'}
              </span>
            </div>
            {ticket.employeeDetails?.location && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Location</span>
                <span className="font-medium text-slate-900 text-right">
                  {ticket.employeeDetails.location}
                </span>
              </div>
            )}
            {ticket.employeeDetails?.phone && (
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Phone</span>
                <span className="font-medium text-slate-900 text-right">
                  {ticket.employeeDetails.phone}
                </span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Assigned Staff</span>
              <span className="font-medium text-slate-900 text-right">
                {ticket.assignedTo?.name || 'Unassigned'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Created Date</span>
              <span className="text-slate-700 text-right text-xs">
                {new Date(ticket.createdAt).toLocaleString()}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Last Updated</span>
              <span className="text-slate-700 text-right text-xs">
                {new Date(ticket.updatedAt).toLocaleString()}
              </span>
            </div>
          </div>

          {user?.role === 'admin' && (
            <form onSubmit={handleAssign} className="card p-5 space-y-3">
              <h3 className="text-sm font-semibold text-navy-900 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-blue-600" />
                Assign Support Staff
              </h3>
              <select
                className="input-field"
                value={selectedStaffId}
                onChange={(e) => setSelectedStaffId(e.target.value)}
                required
              >
                <option value="">Select IT staff member...</option>
                {staffList.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.role}) — {s.workload?.activeTickets ?? 0} active
                  </option>
                ))}
              </select>
              <button type="submit" disabled={actionLoading || !selectedStaffId} className="btn-primary w-full">
                {ticket.assignedTo ? 'Reassign Ticket' : 'Assign Ticket'}
              </button>
            </form>
          )}

          {canUpdateStatus && (
            <form onSubmit={handleStatusUpdate} className="card p-5 space-y-3">
              <h3 className="text-sm font-semibold text-navy-900">
                Update Status & Troubleshooting Notes
              </h3>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
                <select
                  className="input-field"
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {['Resolved', 'Closed'].includes(newStatus)
                    ? 'Resolution Summary'
                    : 'Troubleshooting Note'}
                </label>
                <textarea
                  rows={4}
                  className="input-field"
                  placeholder="Document troubleshooting steps or final resolution..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
              <button type="submit" disabled={actionLoading} className="btn-primary w-full">
                Save Status Update
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default TicketDetailPage;
