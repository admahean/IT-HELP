const express = require('express');
const {
  uploadKnowledgeDocument,
  getKnowledgeDocuments,
  deleteKnowledgeDocument,
} = require('../controllers/knowledgeController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { knowledgeDocUpload } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', getKnowledgeDocuments);
router.post('/upload', authorize('admin'), knowledgeDocUpload.single('document'), uploadKnowledgeDocument);
router.delete('/:id', authorize('admin'), deleteKnowledgeDocument);

module.exports = router;
