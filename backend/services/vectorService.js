const axios = require('axios');
const KnowledgeChunk = require('../models/KnowledgeChunk');
const { getAiConfig } = require('../config/aiConfig');
const { generateEmbedding } = require('./embeddingService');
const { extractKeywords, cosineSimilarity } = require('../utils/textProcessor');

const normalizePineconeHost = (host) => {
  if (!host) return '';
  return host.startsWith('http') ? host.replace(/\/+$/, '') : `https://${host.replace(/\/+$/, '')}`;
};

/**
 * Generates embeddings for document chunks and persists them in MongoDB
 * (and Pinecone if VECTOR_DB=pinecone).
 */
const upsertDocumentChunks = async (doc, rawChunks) => {
  const { vectorDb } = getAiConfig();
  const savedChunks = [];

  for (const chunk of rawChunks) {
    const { vector, provider } = await generateEmbedding(chunk.content);
    const created = await KnowledgeChunk.create({
      documentId: doc._id,
      documentName: doc.documentName,
      chunkIndex: chunk.chunkIndex,
      content: chunk.content,
      embedding: vector,
      keywords: chunk.keywords,
      embeddingProvider: provider,
    });
    savedChunks.push(created);
  }

  if (vectorDb === 'pinecone' && savedChunks.length > 0) {
    const host = normalizePineconeHost(process.env.PINECONE_INDEX_HOST);
    const namespace = process.env.PINECONE_NAMESPACE || 'it-helpdesk';
    await axios.post(
      `${host}/vectors/upsert`,
      {
        namespace,
        vectors: savedChunks.map((c) => ({
          id: c._id.toString(),
          values: c.embedding,
          metadata: {
            documentId: doc._id.toString(),
            documentName: doc.documentName,
            chunkIndex: c.chunkIndex,
          },
        })),
      },
      {
        headers: {
          'Api-Key': process.env.PINECONE_API_KEY,
          'Content-Type': 'application/json',
        },
        timeout: 20000,
      }
    );
  }

  return savedChunks;
};

/**
 * Removes all chunks and vector entries belonging to a KnowledgeDocument.
 */
const deleteDocumentChunks = async (documentId) => {
  const { vectorDb } = getAiConfig();
  const existing = await KnowledgeChunk.find({ documentId }).select('_id');
  const ids = existing.map((c) => c._id.toString());

  if (vectorDb === 'pinecone' && ids.length > 0) {
    try {
      const host = normalizePineconeHost(process.env.PINECONE_INDEX_HOST);
      const namespace = process.env.PINECONE_NAMESPACE || 'it-helpdesk';
      await axios.post(
        `${host}/vectors/delete`,
        { namespace, ids },
        {
          headers: {
            'Api-Key': process.env.PINECONE_API_KEY,
            'Content-Type': 'application/json',
          },
          timeout: 15000,
        }
      );
    } catch (error) {
      console.warn('Pinecone delete failed (continuing MongoDB cleanup):', error.message);
    }
  }

  await KnowledgeChunk.deleteMany({ documentId });
};

/**
 * Searches stored knowledge chunks using the configured vector database.
 */
const searchSimilarChunks = async (queryText, topK = 4) => {
  const { vectorDb } = getAiConfig();
  const { vector: queryVector, provider } = await generateEmbedding(queryText);

  if (vectorDb === 'pinecone') {
    const host = normalizePineconeHost(process.env.PINECONE_INDEX_HOST);
    const namespace = process.env.PINECONE_NAMESPACE || 'it-helpdesk';
    const response = await axios.post(
      `${host}/query`,
      {
        namespace,
        vector: queryVector,
        topK,
        includeMetadata: true,
      },
      {
        headers: {
          'Api-Key': process.env.PINECONE_API_KEY,
          'Content-Type': 'application/json',
        },
        timeout: 20000,
      }
    );

    const matches = response.data?.matches || [];
    const chunkDocs = await KnowledgeChunk.find({
      _id: { $in: matches.map((m) => m.id) },
    }).lean();
    const byId = new Map(chunkDocs.map((d) => [d._id.toString(), d]));

    return matches
      .map((m) => {
        const chunk = byId.get(m.id);
        if (!chunk) return null;
        return {
          chunkId: chunk._id,
          documentId: chunk.documentId,
          documentName: chunk.documentName,
          chunkIndex: chunk.chunkIndex,
          content: chunk.content,
          score: Number((m.score || 0).toFixed(4)),
        };
      })
      .filter(Boolean);
  }

  if (vectorDb === 'atlas-vector') {
    try {
      const indexName = process.env.ATLAS_VECTOR_INDEX_NAME || 'knowledge_vector_index';
      const results = await KnowledgeChunk.aggregate([
        {
          $vectorSearch: {
            index: indexName,
            path: 'embedding',
            queryVector,
            numCandidates: Math.max(topK * 10, 40),
            limit: topK,
          },
        },
        {
          $project: {
            documentId: 1,
            documentName: 1,
            chunkIndex: 1,
            content: 1,
            score: { $meta: 'vectorSearchScore' },
          },
        },
      ]);

      if (results.length > 0) {
        return results.map((r) => ({
          chunkId: r._id,
          documentId: r.documentId,
          documentName: r.documentName,
          chunkIndex: r.chunkIndex,
          content: r.content,
          score: Number((r.score || 0).toFixed(4)),
        }));
      }
    } catch (error) {
      console.warn('Atlas $vectorSearch unavailable, falling back to MongoDB cosine search:', error.message);
    }
  }

  // Standard MongoDB cosine + keyword hybrid search (works locally & on Atlas free tier)
  const chunks = await KnowledgeChunk.find().lean();
  if (chunks.length === 0) {
    return [];
  }

  const queryKeywords = extractKeywords(queryText);

  const scored = chunks.map((chunk) => {
    const canCompareVectors =
      chunk.embeddingProvider === provider &&
      Array.isArray(chunk.embedding) &&
      chunk.embedding.length === queryVector.length;

    const vecScore = canCompareVectors ? cosineSimilarity(queryVector, chunk.embedding) : 0;

    const chunkKeywords = new Set(chunk.keywords || extractKeywords(chunk.content));
    let overlapCount = 0;
    for (const kw of queryKeywords) {
      if (chunkKeywords.has(kw)) {
        overlapCount += 1;
      }
    }
    const keywordScore = queryKeywords.length > 0 ? overlapCount / queryKeywords.length : 0;

    const combinedScore = canCompareVectors
      ? vecScore * 0.65 + keywordScore * 0.35
      : keywordScore;

    return {
      chunkId: chunk._id,
      documentId: chunk.documentId,
      documentName: chunk.documentName,
      chunkIndex: chunk.chunkIndex,
      content: chunk.content,
      score: Number(combinedScore.toFixed(4)),
    };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
};

module.exports = {
  upsertDocumentChunks,
  deleteDocumentChunks,
  searchSimilarChunks,
};
