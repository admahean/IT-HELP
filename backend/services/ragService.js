const { getAiConfig } = require('../config/aiConfig');
const { searchSimilarChunks } = require('./vectorService');
const { generateTroubleshootingResponse } = require('./llmService');

const RELEVANCE_THRESHOLD = 0.14;

/**
 * Executes the full RAG workflow:
 * query -> embedding -> vector retrieval -> relevance filtering -> LLM generation.
 */
const runTroubleshootingRag = async ({ query, history = [] }) => {
  const config = getAiConfig();
  const candidates = await searchSimilarChunks(query, 4);
  const relevantSources = candidates.filter((item) => item.score >= RELEVANCE_THRESHOLD);

  const llmResult = await generateTroubleshootingResponse({
    query,
    sources: relevantSources,
    history,
  });

  return {
    answer: llmResult.answer,
    hasRelevantDocs: relevantSources.length > 0,
    sources: relevantSources.map((s) => ({
      documentId: s.documentId,
      documentName: s.documentName,
      chunkIndex: s.chunkIndex,
      excerpt: s.content.slice(0, 260) + (s.content.length > 260 ? '...' : ''),
      score: s.score,
    })),
    provider: llmResult.provider,
    model: llmResult.model,
    isDemoMode: llmResult.isDemoMode,
    vectorDb: config.vectorDb,
    embeddingProvider: config.embeddingProvider,
    warnings: config.warnings,
    askResolutionConfirmation: true,
  };
};

module.exports = { runTroubleshootingRag };
