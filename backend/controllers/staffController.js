const User = require('../models/User');
const Ticket = require('../models/Ticket');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Get IT support staff members with workload statistics
// @route   GET /api/staff
// @access  Private (Admin)
const getStaffWithWorkload = asyncHandler(async (req, res) => {
  const staffMembers = await User.find({ role: { $in: ['staff', 'admin'] } })
    .select('-password')
    .sort({ role: 1, name: 1 })
    .lean();

  const ticketAgg = await Ticket.aggregate([
    { $match: { assignedTo: { $ne: null } } },
    {
      $group: {
        _id: '$assignedTo',
        totalAssigned: { $sum: 1 },
        assigned: { $sum: { $cond: [{ $eq: ['$status', 'Assigned'] }, 1, 0] } },
        inProgress: { $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] } },
        pending: { $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] } },
        resolved: {
          $sum: { $cond: [{ $in: ['$status', ['Resolved', 'Closed']] }, 1, 0] },
        },
      },
    },
  ]);

  const statsMap = new Map(ticketAgg.map((item) => [item._id.toString(), item]));

  const staff = staffMembers.map((member) => {
    const counts = statsMap.get(member._id.toString()) || {
      totalAssigned: 0,
      assigned: 0,
      inProgress: 0,
      pending: 0,
      resolved: 0,
    };
    return {
      ...member,
      workload: {
        totalAssigned: counts.totalAssigned,
        activeTickets: counts.assigned + counts.inProgress + counts.pending,
        assigned: counts.assigned,
        inProgress: counts.inProgress,
        pending: counts.pending,
        resolved: counts.resolved,
      },
    };
  });

  res.json({ staff });
});

// @desc    Add a new IT support staff member
// @route   POST /api/staff
// @access  Private (Admin)
const addStaffMember = asyncHandler(async (req, res) => {
  const { name, email, password, department, role } = req.body;

  if (!name || !email || !password) {
    res.status(400);
    throw new Error('Name, email, and password are required');
  }

  const existing = await User.findOne({ email: email.toLowerCase().trim() });
  if (existing) {
    res.status(409);
    throw new Error('A user with this email already exists');
  }

  const targetRole = role === 'admin' ? 'admin' : 'staff';
  const staffUser = await User.create({
    name: name.trim(),
    email: email.toLowerCase().trim(),
    password,
    role: targetRole,
    department: department ? department.trim() : 'IT Support',
  });

  res.status(201).json({
    staff: {
      _id: staffUser._id,
      name: staffUser.name,
      email: staffUser.email,
      role: staffUser.role,
      department: staffUser.department,
      isActive: staffUser.isActive,
      createdAt: staffUser.createdAt,
      workload: {
        totalAssigned: 0,
        activeTickets: 0,
        assigned: 0,
        inProgress: 0,
        pending: 0,
        resolved: 0,
      },
    },
  });
});

// @desc    Get all users for admin user management
// @route   GET /api/staff/users
// @access  Private (Admin)
const getAllUsers = asyncHandler(async (req, res) => {
  const users = await User.find().select('-password').sort({ createdAt: -1 });
  res.json({ users });
});

// @desc    Update user role, department, or active status
// @route   PUT /api/staff/users/:id
// @access  Private (Admin)
const updateUser = asyncHandler(async (req, res) => {
  const { role, isActive, department } = req.body;
  const user = await User.findById(req.params.id);

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  if (user._id.toString() === req.user._id.toString() && isActive === false) {
    res.status(400);
    throw new Error('You cannot deactivate your own admin account');
  }

  if (role && ['admin', 'staff', 'employee'].includes(role)) {
    user.role = role;
  }
  if (typeof isActive === 'boolean') {
    user.isActive = isActive;
  }
  if (department !== undefined) {
    user.department = department.trim();
  }

  await user.save();

  res.json({
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
      isActive: user.isActive,
      createdAt: user.createdAt,
    },
  });
});

module.exports = {
  getStaffWithWorkload,
  addStaffMember,
  getAllUsers,
  updateUser,
};
