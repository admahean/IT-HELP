const mongoose = require('mongoose');

const TICKET_CATEGORIES = [
  'Network & Wi-Fi',
  'Hardware',
  'Software',
  'Access & Login',
  'Printer & Peripherals',
  'Email & Collaboration',
  'Security',
  'Other',
];

const TICKET_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

const TICKET_STATUSES = [
  'Open',
  'Assigned',
  'In Progress',
  'Pending',
  'Resolved',
  'Closed',
];

const ticketSchema = new mongoose.Schema(
  {
    ticketId: {
      type: String,
      unique: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Ticket title is required'],
      trim: true,
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      required: [true, 'Problem description is required'],
      trim: true,
    },
    category: {
      type: String,
      enum: TICKET_CATEGORIES,
      default: 'Other',
    },
    priority: {
      type: String,
      enum: TICKET_PRIORITIES,
      default: 'Medium',
    },
    status: {
      type: String,
      enum: TICKET_STATUSES,
      default: 'Open',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    employeeDetails: {
      name: { type: String, trim: true, default: '' },
      email: { type: String, trim: true, default: '' },
      department: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
      location: { type: String, trim: true, default: '' },
    },
    attachment: {
      filename: { type: String, default: '' },
      originalName: { type: String, default: '' },
      path: { type: String, default: '' },
      mimetype: { type: String, default: '' },
      size: { type: Number, default: 0 },
    },
    resolution: {
      notes: { type: String, trim: true, default: '' },
      resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      resolvedAt: { type: Date, default: null },
    },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

ticketSchema.pre('save', async function assignTicketId(next) {
  if (this.ticketId) {
    return next();
  }
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const timePart = Date.now().toString().slice(-4);
  this.ticketId = `TKT-${timePart}${randomSuffix}`;
  return next();
});

const Ticket = mongoose.model('Ticket', ticketSchema);

module.exports = Ticket;
module.exports.TICKET_CATEGORIES = TICKET_CATEGORIES;
module.exports.TICKET_PRIORITIES = TICKET_PRIORITIES;
module.exports.TICKET_STATUSES = TICKET_STATUSES;
