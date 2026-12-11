import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Upload, Send } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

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

const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

const CreateTicketPage = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const prefill = location.state || {};

  const [form, setForm] = useState({
    title: prefill.title || '',
    description: prefill.description || '',
    category: prefill.category || 'Network & Wi-Fi',
    priority: prefill.priority || 'Medium',
    department: user?.department || 'General',
    phone: '',
    location: '',
  });
  const [attachment, setAttachment] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('title', form.title);
      formData.append('description', form.description);
      formData.append('category', form.category);
      formData.append('priority', form.priority);
      formData.append(
        'employeeDetails',
        JSON.stringify({
          name: user?.name || '',
          email: user?.email || '',
          department: form.department,
          phone: form.phone,
          location: form.location,
        })
      );
      if (attachment) {
        formData.append('attachment', attachment);
      }

      const res = await api.post('/tickets', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      showToast(`Ticket ${res.data.ticket.ticketId} submitted`);
      navigate(`/tickets/${res.data.ticket._id}`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to create ticket'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <Link
            to="/tickets"
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-navy-900 mb-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Tickets
          </Link>
          <h1 className="text-2xl font-bold text-navy-900">Create Support Ticket</h1>
          <p className="text-sm text-slate-600">Report a technical issue for IT Helpdesk review</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="card p-6 space-y-5">
        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Ticket Title *</label>
          <input
            type="text"
            required
            className="input-field"
            placeholder="e.g., Laptop cannot connect to corporate Wi-Fi"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Issue Category</label>
            <select
              className="input-field"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Priority</label>
            <select
              className="input-field"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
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
          <label className="block text-sm font-medium text-slate-700 mb-1">Problem Description *</label>
          <textarea
            required
            rows={5}
            className="input-field"
            placeholder="Describe the error message, when it started, and any steps already tried..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>

        <div className="border-t border-slate-200 pt-4">
          <h2 className="text-sm font-semibold text-navy-900 mb-3">Employee Details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Department</label>
              <input
                type="text"
                className="input-field"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Contact Phone</label>
              <input
                type="text"
                className="input-field"
                placeholder="Ext. 4120"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Desk / Location</label>
              <input
                type="text"
                className="input-field"
                placeholder="Building A, Floor 2"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Attachment (Optional — screenshot, PDF, or log up to 5 MB)
          </label>
          <label className="flex items-center gap-3 px-4 py-3 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50">
            <Upload className="w-4 h-4 text-blue-600 shrink-0" />
            <span className="text-sm text-slate-600 truncate">
              {attachment ? attachment.name : 'Choose a file to attach...'}
            </span>
            <input
              type="file"
              className="hidden"
              accept=".png,.jpg,.jpeg,.pdf,.txt,.log"
              onChange={(e) => setAttachment(e.target.files?.[0] || null)}
            />
          </label>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Link to="/tickets" className="btn-secondary">
            Cancel
          </Link>
          <button type="submit" disabled={submitting} className="btn-primary">
            <Send className="w-4 h-4" />
            {submitting ? 'Submitting...' : 'Submit Ticket'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateTicketPage;
