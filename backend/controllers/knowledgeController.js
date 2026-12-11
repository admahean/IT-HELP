const fs = require('fs');
const path = require('path');
const KnowledgeDocument = require('../models/KnowledgeDocument');
const asyncHandler = require('../utils/asyncHandler');
const { extractTextFromFile, chunkText } = require('../utils/textProcessor');
const { upsertDocumentChunks, deleteDocumentChunks } = require('../services/vectorService');

// @desc    Upload and index a PDF or TXT troubleshooting guide
// @route   POST /api/knowledge/upload
// @access  Private (Admin)
const uploadKnowledgeDocument = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error('Please upload a PDF or TXT document');
  }

  const ext = path.extname(req.file.originalname).toLowerCase().replace('.', '');
  if (!['pdf', 'txt'].includes(ext)) {
    fs.unlinkSync(req.file.path);
    res.status(400);
    throw new Error('Only PDF and TXT files are supported');
  }

  const docName = (req.body.documentName || req.file.originalname).trim();
  const doc = await KnowledgeDocument.create({
    documentName: docName,
    originalName: req.file.originalname,
    fileType: ext,
    filePath: req.file.path,
    fileSize: req.file.size,
    uploadedBy: req.user._id,
    processingStatus: 'processing',
  });

  try {
    const rawText = await extractTextFromFile(req.file.path, ext);
    const chunks = chunkText(rawText);

    if (chunks.length === 0) {
      throw new Error('No readable text content could be extracted from this file');
    }

    const savedChunks = await upsertDocumentChunks(doc, chunks);
    doc.processingStatus = 'completed';
    doc.chunkCount = savedChunks.length;
    await doc.save();

    const populated = await KnowledgeDocument.findById(doc._id).populate('uploadedBy', 'name email');
    res.status(201).json({ document: populated });
  } catch (error) {
    doc.processingStatus = 'failed';
    doc.errorMessage = error.message;
    await doc.save();

    res.status(422);
    throw new Error(`Document processing failed: ${error.message}`);
  }
});

// @desc    List uploaded knowledge base documents
// @route   GET /api/knowledge
// @access  Private
const getKnowledgeDocuments = asyncHandler(async (req, res) => {
  const documents = await KnowledgeDocument.find()
    .populate('uploadedBy', 'name email')
    .sort({ uploadDate: -1 });

  res.json({ documents });
});

// @desc    Delete a knowledge document and its chunks/vectors
// @route   DELETE /api/knowledge/:id
// @access  Private (Admin)
const deleteKnowledgeDocument = asyncHandler(async (req, res) => {
  const doc = await KnowledgeDocument.findById(req.params.id);
  if (!doc) {
    res.status(404);
    throw new Error('Knowledge document not found');
  }

  await deleteDocumentChunks(doc._id);

  if (doc.filePath && fs.existsSync(doc.filePath)) {
    fs.unlinkSync(doc.filePath);
  }

  await doc.deleteOne();
  res.json({ message: `Deleted "${doc.documentName}" and its indexed chunks` });
});

module.exports = {
  uploadKnowledgeDocument,
  getKnowledgeDocuments,
  deleteKnowledgeDocument,
};
