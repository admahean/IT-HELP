import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ticket,
  FolderOpen,
  Clock,
  Loader2,
  CheckCircle2,
  PlusCircle,
  Bot,
  Activity,
} from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';

const BAR_COLORS = {
  Open: 'bg-blue-600',
  Assigned: 'bg-indigo-500',
  'In Progress': 'bg-amber-500',
  Pending: 'bg-slate-500',
  Resolved: 'bg-emerald-600',
  Closed: 'bg-slate-700',
};

const PRIORITY_COLORS = {
  Low: 'bg-slate-400',
  Medium: 'bg-blue-500',
  High: 'bg-orange-500',
  Critical: 'bg-red-600',
};

const DashboardPage = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await api.get('/dashboard/stats');
        setStats(res.data);
      } catch (err) {
        setError(extractErrorMessage(err, 'Failed to load dashboard statistics'));
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="card p-8 flex items-center justify-center gap-3 text-slate-600 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
        Loading dashboard metrics...
      </div>
    );
  }

  if (error) {
    return <div className="card p-6 text-sm text-red-700 bg-red-50 border-red-200">{error}</div>;
  }

  const summary = stats?.summary || {};
  const total = summary.total || 0;

  const cards = [
    { label: 'Total Tickets', value: summary.total || 0, icon: Ticket, tone: 'text-navy-900 bg-slate-100' },
    { label: 'Open Tickets', value: summary.open || 0, icon: FolderOpen, tone: 'text-blue-600 bg-blue-50' },
    { label: 'Pending Tickets', value: summary.pending || 0, icon: Clock, tone: 'text-slate-700 bg-slate-100' },
    { label: 'In Progress', value: summary.inProgress || 0, icon: Activity, tone: 'text-amber-600 bg-amber-50' },
    { label: 'Resolved Tickets', value: summary.resolved || 0, icon: CheckCircle2, tone: 'text-emerald-600 bg-emerald-50' },
  ];

  const statusOrder = ['Open', 'Assigned', 'In Progress', 'Pending', 'Resolved', 'Closed'];
  const statusMap = new Map((stats?.statusBreakdown || []).map((s) => [s.label, s.count]));
  const priorityOrder = ['Critical', 'High', 'Medium', 'Low'];
  const priorityMap = new Map((stats?.priorityBreakdown || []).map((p) => [p.label, p.count]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">
            Welcome back, {user?.name}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {user?.role === 'admin'
              ? 'Organization-wide IT support metrics and ticket activity'
              : user?.role === 'staff'
              ? 'Your assigned support queue and resolution metrics'
              : 'Track your support requests or troubleshoot with AI'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link to="/ai-assistant" className="btn-secondary">
            <Bot className="w-4 h-4 text-blue-600" />
            AI Troubleshooting
          </Link>
          <Link to="/tickets/new" className="btn-primary">
            <PlusCircle className="w-4 h-4" />
            Create Ticket
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="card p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{card.label}</p>
                <p className="text-2xl font-bold text-navy-900 mt-1">{card.value}</p>
              </div>
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${card.tone}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h2 className="text-base font-semibold text-navy-900 mb-4">Ticket Status Distribution</h2>
          {total === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No tickets recorded yet.</p>
          ) : (
            <div className="space-y-3.5">
              {statusOrder.map((status) => {
                const count = statusMap.get(status) || 0;
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                return (
                  <div key={status}>
                    <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1">
                      <span>{status}</span>
                      <span>
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${BAR_COLORS[status] || 'bg-blue-600'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card p-5">
          <h2 className="text-base font-semibold text-navy-900 mb-4">Tickets by Priority</h2>
          {total === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">No priority data available yet.</p>
          ) : (
            <div className="space-y-4">
              {priorityOrder.map((priority) => {
                const count = priorityMap.get(priority) || 0;
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                return (
                  <div key={priority}>
                    <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1">
                      <span>{priority}</span>
                      <span>
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${PRIORITY_COLORS[priority]}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Ticket Activities */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-navy-900">Recent Ticket Activities</h2>
          <Link to="/tickets" className="text-xs font-medium text-blue-600 hover:text-blue-700">
            View all tickets
          </Link>
        </div>

        {!stats?.recentActivities?.length ? (
          <div className="p-6 text-sm text-slate-500 text-center">No ticket activity recorded yet.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {stats.recentActivities.map((item) => (
              <div key={item._id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {item.ticketId ? (
                      <Link
                        to={`/tickets/${item.ticketId._id}`}
                        className="text-xs font-semibold text-blue-600 hover:underline"
                      >
                        {item.ticketId.ticketId}
                      </Link>
                    ) : null}
                    <span className="text-sm font-medium text-slate-900">{item.action}</span>
                    {item.ticketId?.status && <StatusBadge status={item.ticketId.status} />}
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{item.description}</p>
                </div>
                <div className="text-xs text-slate-400 shrink-0">
                  {new Date(item.timestamp).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardPage;
