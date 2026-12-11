import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Search, Eye, Loader2 } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { StatusBadge, PriorityBadge } from '../components/StatusBadge';

const STATUS_OPTIONS = ['All', 'Open', 'Assigned', 'In Progress', 'Pending', 'Resolved', 'Closed'];
const PRIORITY_OPTIONS = ['All', 'Low', 'Medium', 'High', 'Critical'];

const TicketsPage = () => {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const [priority, setPriority] = useState('All');

  const fetchTickets = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/tickets', {
        params: {
          search: search.trim() || undefined,
          status: status !== 'All' ? status : undefined,
          priority: priority !== 'All' ? priority : undefined,
        },
      });
      setTickets(res.data.tickets || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load tickets'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, [status, priority]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchTickets();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Support Tickets</h1>
          <p className="text-sm text-slate-600">Search, filter, track, and resolve IT support tickets</p>
        </div>
        <Link to="/tickets/new" className="btn-primary">
          <PlusCircle className="w-4 h-4" />
          New Ticket
        </Link>
      </div>

      {/* Search & Filters */}
      <div className="card p-4">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              className="input-field pl-9"
              placeholder="Search by Ticket ID, title, or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="input-field"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                Status: {opt}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              className="input-field"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              aria-label="Filter by priority"
            >
              {PRIORITY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  Priority: {opt}
                </option>
              ))}
            </select>
            <button type="submit" className="btn-primary shrink-0">
              Search
            </button>
          </div>
        </form>
      </div>

      {error && <div className="card p-4 text-sm text-red-700 bg-red-50 border-red-200">{error}</div>}

      {/* Tickets Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-8 flex items-center justify-center gap-2 text-sm text-slate-600">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            Loading tickets...
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-600">No tickets match your current filters.</p>
            <Link to="/tickets/new" className="btn-primary mt-3 inline-flex">
              Create First Ticket
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                  <th className="px-4 py-3">Ticket ID</th>
                  <th className="px-4 py-3">Issue</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Assigned Staff</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {tickets.map((t) => (
                  <tr key={t._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-blue-700 whitespace-nowrap">
                      <Link to={`/tickets/${t._id}`} className="hover:underline">
                        {t.ticketId}
                      </Link>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <div className="font-medium text-slate-900 truncate">{t.title}</div>
                      <div className="text-xs text-slate-500 truncate">
                        By {t.createdBy?.name || 'Unknown'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{t.category}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <PriorityBadge priority={t.priority} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {t.assignedTo?.name || <span className="text-slate-400 italic">Unassigned</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {new Date(t.updatedAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <Link
                        to={`/tickets/${t._id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default TicketsPage;
