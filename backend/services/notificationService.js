const Notification = require('../models/Notification');
const User = require('../models/User');

/**
 * Creates in-app notifications for a deduplicated list of user IDs.
 */
const notifyUsers = async ({ userIds = [], ticketId = null, message, type = 'status_updated' }) => {
  const uniqueIds = [...new Set(userIds.filter(Boolean).map((id) => id.toString()))];
  if (uniqueIds.length === 0 || !message) {
    return [];
  }

  const docs = uniqueIds.map((userId) => ({
    userId,
    ticketId,
    message,
    type,
  }));

  return Notification.insertMany(docs);
};

/**
 * Sends an in-app notification to all active admin users.
 */
const notifyAdmins = async ({ ticketId = null, message, type = 'ticket_created', excludeUserId = null }) => {
  const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
  const adminIds = admins
    .map((a) => a._id.toString())
    .filter((id) => !excludeUserId || id !== excludeUserId.toString());

  return notifyUsers({ userIds: adminIds, ticketId, message, type });
};

module.exports = {
  notifyUsers,
  notifyAdmins,
};
