const fs = require('fs');
const Ticket = require('../models/Ticket');
const { TICKET_STATUSES } = require('../models/Ticket');
const TicketActivity = require('../models/TicketActivity');
const Notification = require('../models/Notification');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { notifyUsers, notifyAdmins } = require('../services/notificationService');

const canAccessTicket = (ticket, user) => {
  if (user.role === 'admin') return true;
  if (user.role === 'staff') {
    return ticket.assignedTo && ticket.assignedTo._id
      ? ticket.assignedTo._id.toString() === user._id.toString()
      : ticket.assignedTo && ticket.assignedTo.toString() === user._id.toString();
  }
  const creatorId = ticket.createdBy && ticket.createdBy._id
    ? ticket.createdBy._id.toString()
    : ticket.createdBy.toString();
  return creatorId === user._id.toString();
};

const parseEmployeeDetails = (rawDetails, user) => {
  let parsed = rawDetails;
  if (typeof rawDetails === 'string') {
    try {
      parsed = JSON.parse(rawDetails);
    } catch {
      parsed = {};
    }
  }
  parsed = parsed || {};
  return {
    name: parsed.name || user.name || '',
    email: parsed.email || user.email || '',
    department: parsed.department || user.department || 'General',
    phone: parsed.phone || '',
    location: parsed.location || '',
  };
};

// @desc    Create a new support ticket
// @route   POST /api/tickets
// @access  Private
const createTicket = asyncHandler(async (req, res) => {
  const { title, description, category, priority, employeeDetails } = req.body;

  if (!title || !description) {
    res.status(400);
    throw new Error('Ticket title and problem description are required');
  }

  const ticketData = {
    title: title.trim(),
    description: description.trim(),
    category: category || 'Other',
    priority: priority || 'Medium',
    status: 'Open',
    createdBy: req.user._id,
    employeeDetails: parseEmployeeDetails(employeeDetails, req.user),
  };

  if (req.file) {
    ticketData.attachment = {
      filename: req.file.filename,
      originalName: req.file.originalname,
      path: `/uploads/tickets/${req.file.filename}`,
      mimetype: req.file.mimetype,
      size: req.file.size,
    };
  }

  const ticket = await Ticket.create(ticketData);

  await TicketActivity.create({
    ticketId: ticket._id,
    action: 'Ticket Created',
    description: `Ticket ${ticket.ticketId} created with ${ticket.priority} priority.`,
    performedBy: req.user._id,
  });

  await notifyAdmins({
    ticketId: ticket._id,
    message: `New ${ticket.priority} ticket ${ticket.ticketId}: "${ticket.title}" submitted by ${req.user.name}.`,
    type: 'ticket_created',
    excludeUserId: req.user._id,
  });

  const populated = await Ticket.findById(ticket._id)
    .populate('createdBy', 'name email role department')
    .populate('assignedTo', 'name email role department');

  res.status(201).json({ ticket: populated });
});

// @desc    Get tickets (role-scoped with search & filter)
// @route   GET /api/tickets
// @access  Private
const getTickets = asyncHandler(async (req, res) => {
  const { search, status, priority, category } = req.query;
  const query = {};

  if (req.user.role === 'employee') {
    query.createdBy = req.user._id;
  } else if (req.user.role === 'staff') {
    query.assignedTo = req.user._id;
  }

  if (status && status !== 'All') {
    query.status = status;
  }
  if (priority && priority !== 'All') {
    query.priority = priority;
  }
  if (category && category !== 'All') {
    query.category = category;
  }
  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    query.$or = [{ ticketId: regex }, { title: regex }, { description: regex }];
  }

  const tickets = await Ticket.find(query)
    .populate('createdBy', 'name email role department')
    .populate('assignedTo', 'name email role department')
    .sort({ updatedAt: -1 });

  res.json({ tickets });
});

// @desc    Get single ticket with activity timeline
// @route   GET /api/tickets/:id
// @access  Private
const getTicketById = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id)
    .populate('createdBy', 'name email role department')
    .populate('assignedTo', 'name email role department')
    .populate('resolution.resolvedBy', 'name email role');

  if (!ticket) {
    res.status(404);
    throw new Error('Ticket not found');
  }

  if (!canAccessTicket(ticket, req.user)) {
    res.status(403);
    throw new Error('Access denied: you do not have permission to view this ticket');
  }

  const activities = await TicketActivity.find({ ticketId: ticket._id })
    .populate('performedBy', 'name email role')
    .sort({ timestamp: -1 });

  res.json({ ticket, activities });
});

// @desc    Update ticket details
// @route   PUT /api/tickets/:id
// @access  Private (Admin or ticket creator while Open/Assigned)
const updateTicket = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) {
    res.status(404);
    throw new Error('Ticket not found');
  }

  const isOwner = ticket.createdBy.toString() === req.user._id.toString();
  if (req.user.role !== 'admin' && !isOwner) {
    res.status(403);
    throw new Error('Only administrators or the ticket creator can edit ticket details');
  }

  if (req.user.role !== 'admin' && !['Open', 'Assigned'].includes(ticket.status)) {
    res.status(400);
    throw new Error('Tickets can only be edited by the creator while Open or Assigned');
  }

  const { title, description, category, priority, employeeDetails } = req.body;
  if (title !== undefined) ticket.title = title.trim();
  if (description !== undefined) ticket.description = description.trim();
  if (category !== undefined) ticket.category = category;
  if (priority !== undefined) ticket.priority = priority;
  if (employeeDetails !== undefined) {
    ticket.employeeDetails = parseEmployeeDetails(employeeDetails, req.user);
  }

  await ticket.save();

  await TicketActivity.create({
    ticketId: ticket._id,
    action: 'Ticket Updated',
    description: `Ticket details updated by ${req.user.name}.`,
    performedBy: req.user._id,
  });

  const populated = await Ticket.findById(ticket._id)
    .populate('createdBy', 'name email role department')
    .populate('assignedTo', 'name email role department');

  res.json({ ticket: populated });
});

// @desc    Delete a ticket
// @route   DELETE /api/tickets/:id
// @access  Private (Admin, or creator while status is Open)
const deleteTicket = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) {
    res.status(404);
    throw new Error('Ticket not found');
  }

  const isOwner = ticket.createdBy.toString() === req.user._id.toString();
  if (req.user.role !== 'admin' && !(isOwner && ticket.status === 'Open')) {
    res.status(403);
    throw new Error('Only administrators can delete active tickets, or creators while Open');
  }

  if (ticket.attachment?.filename) {
    const filePath = require('path').join(__dirname, '..', 'uploads', 'tickets', ticket.attachment.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  await TicketActivity.deleteMany({ ticketId: ticket._id });
  await Notification.deleteMany({ ticketId: ticket._id });
  await ticket.deleteOne();

  res.json({ message: `Ticket ${ticket.ticketId} deleted successfully` });
});

// @desc    Assign a ticket to IT support staff
// @route   PUT /api/tickets/:id/assign
// @access  Private (Admin)
const assignTicket = asyncHandler(async (req, res) => {
  const { staffId } = req.body;
  if (!staffId) {
    res.status(400);
    throw new Error('staffId is required');
  }

  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) {
    res.status(404);
    throw new Error('Ticket not found');
  }

  const staffUser = await User.findById(staffId);
  if (!staffUser || !['staff', 'admin'].includes(staffUser.role) || !staffUser.isActive) {
    res.status(400);
    throw new Error('Selected user is not an active IT support staff member');
  }

  ticket.assignedTo = staffUser._id;
  if (ticket.status === 'Open') {
    ticket.status = 'Assigned';
  }
  await ticket.save();

  await TicketActivity.create({
    ticketId: ticket._id,
    action: 'Ticket Assigned',
    description: `Assigned to ${staffUser.name} (${staffUser.email}) by ${req.user.name}.`,
    performedBy: req.user._id,
  });

  await notifyUsers({
    userIds: [staffUser._id, ticket.createdBy],
    ticketId: ticket._id,
    message: `Ticket ${ticket.ticketId} ("${ticket.title}") has been assigned to ${staffUser.name}.`,
    type: 'ticket_assigned',
  });

  const populated = await Ticket.findById(ticket._id)
    .populate('createdBy', 'name email role department')
    .populate('assignedTo', 'name email role department');

  res.json({ ticket: populated });
});

// @desc    Update ticket status and add troubleshooting/resolution notes
// @route   PUT /api/tickets/:id/status
// @access  Private (Admin or assigned IT Staff)
const updateTicketStatus = asyncHandler(async (req, res) => {
  const { status, note, resolutionNotes } = req.body;

  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) {
    res.status(404);
    throw new Error('Ticket not found');
  }

  if (req.user.role === 'employee') {
    res.status(403);
    throw new Error('Employees cannot change ticket workflow status');
  }

  if (
    req.user.role === 'staff' &&
    (!ticket.assignedTo || ticket.assignedTo.toString() !== req.user._id.toString())
  ) {
    res.status(403);
    throw new Error('You can only update tickets assigned to you');
  }

  const previousStatus = ticket.status;
  if (status) {
    if (!TICKET_STATUSES.includes(status)) {
      res.status(400);
      throw new Error(`Invalid status. Allowed: ${TICKET_STATUSES.join(', ')}`);
    }
    ticket.status = status;
  }

  const finalResolution = resolutionNotes !== undefined ? resolutionNotes : note;
  if (ticket.status === 'Resolved' || ticket.status === 'Closed') {
    if (finalResolution && finalResolution.trim()) {
      ticket.resolution = {
        notes: finalResolution.trim(),
        resolvedBy: req.user._id,
        resolvedAt: ticket.resolution?.resolvedAt || new Date(),
      };
    } else if (!ticket.resolution?.resolvedAt) {
      ticket.resolution = {
        notes: ticket.resolution?.notes || 'Marked as resolved.',
        resolvedBy: req.user._id,
        resolvedAt: new Date(),
      };
    }
  }

  await ticket.save();

  const activityAction =
    status && status !== previousStatus ? `Status Changed to ${ticket.status}` : 'Troubleshooting Note Added';
  const noteText = (note || resolutionNotes || '').trim();
  const activityDesc = noteText
    ? `${activityAction} by ${req.user.name}: ${noteText}`
    : `${activityAction} by ${req.user.name} (from ${previousStatus}).`;

  await TicketActivity.create({
    ticketId: ticket._id,
    action: activityAction,
    description: activityDesc,
    performedBy: req.user._id,
  });

  const isResolved = ticket.status === 'Resolved' || ticket.status === 'Closed';
  await notifyUsers({
    userIds: [ticket.createdBy, ticket.assignedTo].filter(
      (id) => id && id.toString() !== req.user._id.toString()
    ),
    ticketId: ticket._id,
    message: `Ticket ${ticket.ticketId} updated to "${ticket.status}" by ${req.user.name}.`,
    type: isResolved ? 'ticket_resolved' : 'status_updated',
  });

  if (req.user.role !== 'admin') {
    await notifyAdmins({
      ticketId: ticket._id,
      message: `Ticket ${ticket.ticketId} updated to "${ticket.status}" by ${req.user.name}.`,
      type: isResolved ? 'ticket_resolved' : 'status_updated',
      excludeUserId: req.user._id,
    });
  }

  const populated = await Ticket.findById(ticket._id)
    .populate('createdBy', 'name email role department')
    .populate('assignedTo', 'name email role department')
    .populate('resolution.resolvedBy', 'name email role');

  res.json({ ticket: populated });
});

module.exports = {
  createTicket,
  getTickets,
  getTicketById,
  updateTicket,
  deleteTicket,
  assignTicket,
  updateTicketStatus,
};
