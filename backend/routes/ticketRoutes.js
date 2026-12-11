const express = require('express');
const {
  createTicket,
  getTickets,
  getTicketById,
  updateTicket,
  deleteTicket,
  assignTicket,
  updateTicketStatus,
} = require('../controllers/ticketController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { ticketAttachmentUpload } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .post(ticketAttachmentUpload.single('attachment'), createTicket)
  .get(getTickets);

router
  .route('/:id')
  .get(getTicketById)
  .put(updateTicket)
  .delete(deleteTicket);

router.put('/:id/assign', authorize('admin'), assignTicket);
router.put('/:id/status', authorize('admin', 'staff'), updateTicketStatus);

module.exports = router;
