const Ticket = require('../models/Ticket');
const TicketActivity = require('../models/TicketActivity');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Get dashboard ticket counts, breakdowns, and recent activity
// @route   GET /api/dashboard/stats
// @access  Private
const getDashboardStats = asyncHandler(async (req, res) => {
  const matchFilter = {};
  if (req.user.role === 'employee') {
    matchFilter.createdBy = req.user._id;
  } else if (req.user.role === 'staff') {
    matchFilter.assignedTo = req.user._id;
  }

  const [statusAgg, priorityAgg, categoryAgg] = await Promise.all([
    Ticket.aggregate([
      { $match: matchFilter },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Ticket.aggregate([
      { $match: matchFilter },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]),
    Ticket.aggregate([
      { $match: matchFilter },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
  ]);

  const statusMap = new Map(statusAgg.map((s) => [s._id, s.count]));
  const totalTickets = statusAgg.reduce((sum, s) => sum + s.count, 0);

  const summary = {
    total: totalTickets,
    open: statusMap.get('Open') || 0,
    assigned: statusMap.get('Assigned') || 0,
    inProgress: statusMap.get('In Progress') || 0,
    pending: statusMap.get('Pending') || 0,
    resolved: (statusMap.get('Resolved') || 0) + (statusMap.get('Closed') || 0),
    closed: statusMap.get('Closed') || 0,
  };

  let activityQuery = {};
  if (req.user.role !== 'admin') {
    const visibleTickets = await Ticket.find(matchFilter).select('_id').lean();
    activityQuery = { ticketId: { $in: visibleTickets.map((t) => t._id) } };
  }

  const recentActivities = await TicketActivity.find(activityQuery)
    .populate('ticketId', 'ticketId title status priority')
    .populate('performedBy', 'name role')
    .sort({ timestamp: -1 })
    .limit(10);

  res.json({
    summary,
    statusBreakdown: statusAgg.map((s) => ({ label: s._id, count: s.count })),
    priorityBreakdown: priorityAgg.map((p) => ({ label: p._id, count: p.count })),
    categoryBreakdown: categoryAgg.map((c) => ({ label: c._id, count: c.count })),
    recentActivities,
  });
});

module.exports = { getDashboardStats };
