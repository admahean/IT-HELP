const express = require('express');
const {
  getAiStatus,
  chatWithAssistant,
  troubleshootIssue,
} = require('../controllers/aiController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/status', getAiStatus);
router.post('/chat', chatWithAssistant);
router.post('/troubleshoot', troubleshootIssue);

module.exports = router;
