const express = require('express');
const {
  getStaffWithWorkload,
  addStaffMember,
  getAllUsers,
  updateUser,
} = require('../controllers/staffController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, authorize('admin'));

router.route('/').get(getStaffWithWorkload).post(addStaffMember);
router.get('/users', getAllUsers);
router.put('/users/:id', updateUser);

module.exports = router;
