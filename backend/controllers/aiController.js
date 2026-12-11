const KnowledgeDocument = require('../models/KnowledgeDocument');
const KnowledgeChunk = require('../models/KnowledgeChunk');
const { getAiConfig } = require('../config/aiConfig');
const { runTroubleshootingRag } = require('../services/ragService');
const asyncHandler = require('../utils/asyncHandler');

// @desc    Return non-sensitive AI/RAG configuration & knowledge index status
// @route   GET /api/ai/status
// @access  Private
const getAiStatus = asyncHandler(async (req, res) => {
  const config = getAiConfig();
  const [documentCount, chunkCount] = await Promise.all([
    KnowledgeDocument.countDocuments({ processingStatus: 'completed' }),
    KnowledgeChunk.countDocuments(),
  ]);

  res.json({
    ...config,
    indexedDocuments: documentCount,
    indexedChunks: chunkCount,
  });
});

// @desc    Chat with AI Troubleshooting Assistant (RAG-powered)
// @route   POST /api/ai/chat
// @access  Private
const chatWithAssistant = asyncHandler(async (req, res) => {
  const query = (req.body.message || req.body.query || '').trim();
  const history = Array.isArray(req.body.history) ? req.body.history : [];

  if (!query) {
    res.status(400);
    throw new Error('Please enter a technical problem or question');
  }

  const result = await runTroubleshootingRag({ query, history });
  res.json(result);
});

// @desc    Troubleshoot an IT issue using RAG knowledge base
// @route   POST /api/ai/troubleshoot
// @access  Private
const troubleshootIssue = asyncHandler(async (req, res) => {
  const query = (req.body.problem || req.body.message || req.body.query || '').trim();
  if (!query) {
    res.status(400);
    throw new Error('Please provide a problem description to troubleshoot');
  }

  const result = await runTroubleshootingRag({ query, history: [] });
  res.json(result);
});

module.exports = {
  getAiStatus,
  chatWithAssistant,
  troubleshootIssue,
};
