const mongoose = require('mongoose');

const knowledgeChunkSchema = new mongoose.Schema({
  documentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'KnowledgeDocument',
    required: true,
    index: true,
  },
  documentName: {
    type: String,
    required: true,
  },
  chunkIndex: {
    type: Number,
    required: true,
  },
  content: {
    type: String,
    required: true,
  },
  embedding: {
    type: [Number],
    default: [],
  },
  keywords: {
    type: [String],
    default: [],
  },
  embeddingProvider: {
    type: String,
    default: 'demo',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('KnowledgeChunk', knowledgeChunkSchema);
